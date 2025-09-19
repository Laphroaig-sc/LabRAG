const API_URL = 'http://127.0.0.1:8000/chat';

export async function fetchStreamedChat(question, history) {
    const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question, chat_history: history })
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'サーバーとの通信に失敗しました。' }));
        throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
    }
    if (!response.body) {
        throw new Error('Streaming response not available.');
    }

    return response.body.pipeThrough(new TextDecoderStream()).getReader();
}