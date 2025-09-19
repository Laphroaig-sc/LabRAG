import os
import asyncio
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from typing import List

from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage
from langchain.chains.combine_documents import create_stuff_documents_chain
from langchain.chains import create_history_aware_retriever
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_community.vectorstores import FAISS
from langchain_community.cross_encoders import HuggingFaceCrossEncoder
from langchain_community.embeddings import HuggingFaceEmbeddings


# --- Initial Setup ---
if "GOOGLE_API_KEY" not in os.environ:
    raise ValueError("The environment variable 'GOOGLE_API_KEY' is not set.")

# --- Initializing the FastAPI app ---
app = FastAPI(title="RAG Chatbot Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Global variables ---
llm = None
retriever = None
cross_encoder = None
history_aware_retriever_chain = None
Youtube_chain = None

@app.on_event("startup")
async def startup_event():
    global llm, retriever, cross_encoder, history_aware_retriever_chain, Youtube_chain
    try:
        print("Loading models, DB, and Reranker...")
        llm = ChatGoogleGenerativeAI(model="gemini-1.5-flash", temperature=0.7)
        
        model_name = "intfloat/multilingual-e5-large"
        model_kwargs = {'device': 'cpu'}
        encode_kwargs = {'normalize_embeddings': True}
        
        embeddings = HuggingFaceEmbeddings(
            model_name=model_name,
            model_kwargs=model_kwargs,
            encode_kwargs=encode_kwargs
        )
        print(f"Embedding model '{model_name}' loaded on CPU.")
        
        # Note: This FAISS index must be recreated with the HuggingFace model above.
        vectorstore = FAISS.load_local("faiss_index", embeddings, allow_dangerous_deserialization=True)
        retriever = vectorstore.as_retriever(search_kwargs={"k": 5})
        cross_encoder = HuggingFaceCrossEncoder(model_name="BAAI/bge-reranker-base")

        contextualize_q_system_prompt = "Given a chat history and the latest user question which might reference context in the chat history, formulate a standalone question which can be understood without the chat history. Do NOT answer the question, just reformulate it if needed and otherwise return it as is."
        contextualize_q_prompt = ChatPromptTemplate.from_messages([
            ("system", contextualize_q_system_prompt),
            MessagesPlaceholder("chat_history"),
            ("human", "{input}"),
        ])
        history_aware_retriever_chain = create_history_aware_retriever(llm, retriever, contextualize_q_prompt)

        qa_system_prompt = "You are an assistant for question-answering tasks. Use the following pieces of retrieved context to answer the question. If you don't know the answer, just say that you don't know. Keep the answer concise.\n\n{context}"
        qa_prompt = ChatPromptTemplate.from_messages([
            ("system", qa_system_prompt),
            MessagesPlaceholder("chat_history"),
            ("human", "{input}"),
        ])
        Youtube_chain = create_stuff_documents_chain(llm, qa_prompt)

        print("Components loaded successfully.")
    except Exception as e:
        if "faiss" in str(e).lower():
            print("\n---")
            print("🚨 FAISS index loading failed.")
            print("If you changed the embedding model, you need to recreate the index.")
            print("Please refer to the 'Recreating the FAISS Index' section below to create the index with the new model.")
            print("---\n")
        raise RuntimeError(f"Failed to initialize models: {e}") from e

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    question: str
    chat_history: List[ChatMessage]

@app.post("/chat")
async def chat(request: ChatRequest):
    if not request.question:
        raise HTTPException(status_code=400, detail="The question is empty.")
    
    lc_chat_history = [
        HumanMessage(content=msg.content) if msg.role == "user" else AIMessage(content=msg.content)
        for msg in request.chat_history
    ]

    async def stream_generator():
        try:
            # Query Reformulation and Initial Retrieval
            retrieved_docs = await history_aware_retriever_chain.ainvoke({
                "input": request.question,
                "chat_history": lc_chat_history
            })

            source_candidates = retrieved_docs
            reranked_docs = []
            if source_candidates:
                # Sorting by Reranker
                pairs = [[request.question, doc.page_content] for doc in source_candidates]
                scores = cross_encoder.score(pairs)
                reranked_docs_with_scores = sorted(zip(scores, source_candidates), key=lambda x: x[0], reverse=True)
                reranked_docs = [doc for score, doc in reranked_docs_with_scores[:3]]

            # Answer Generation (Streaming)
            answer_stream = Youtube_chain.astream({
                "input": request.question,
                "context": reranked_docs,
                "chat_history": lc_chat_history
            })
            
            async for token in answer_stream:
                yield f"event: token\ndata: {json.dumps({'content': token})}\n\n"
                await asyncio.sleep(0.01)

            sources = []
            if source_candidates:
                for doc in source_candidates:
                    sources.append({
                        "source": os.path.basename(doc.metadata.get("source", "Unknown Source")),
                        "content": doc.page_content
                    })
            yield f"event: sources\ndata: {json.dumps(sources)}\n\n"

            yield "event: end\ndata: {}\n\n"

        except Exception as e:
            print(f"Error during stream generation: {e}")
            yield f"event: error\ndata: {json.dumps({'detail': str(e)})}\n\n"

    return StreamingResponse(stream_generator(), media_type="text/event-stream")
