# create_index.py
from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import HuggingFaceEmbeddings

# --- 1. 埋め込みモデルの準備 (メインのアプリと全く同じ設定) ---
print("Loading embedding model...")
model_name = "intfloat/multilingual-e5-large"
model_kwargs = {'device': 'cpu'}
encode_kwargs = {'normalize_embeddings': True}
embeddings = HuggingFaceEmbeddings(
    model_name=model_name,
    model_kwargs=model_kwargs,
    encode_kwargs=encode_kwargs
)

# --- 2. ドキュメントの読み込み ---
# ここでは例として 'my_documents' フォルダ内の .txt ファイルを読み込みます
# ご自身のドキュメントがあるフォルダパスに変更してください
print("Loading documents...")
loader = DirectoryLoader('knowledge', glob="**/*.md", loader_cls=TextLoader, loader_kwargs={'encoding': 'utf-8'})
docs = loader.load()

# --- 3. ドキュメントの分割 ---
print("Splitting documents...")
text_splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
documents = text_splitter.split_documents(docs)

# --- 4. ベクトルストアの作成と保存 ---
print(f"Creating FAISS index from {len(documents)} document chunks...")
vectorstore = FAISS.from_documents(documents, embeddings)
vectorstore.save_local("faiss_index") # メインアプリが読み込む 'faiss_index' という名前で保存

print("✅ FAISS index has been created successfully in 'faiss_index' folder.")