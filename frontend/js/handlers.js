import { fetchStreamedChat } from './api.js';
import { conversations, currentConversationId, setCurrentConversationId, actionTargetId, setActionTargetId, setGeneratingStatus, isGenerating, findConversation, addConversation, removeConversation, saveConversations } from './state.js';
// appendSources を ui.js からインポートする
import { renderHistoryList, addChatMessage, showDropdownMenu, openModal, hideModals, appendSources } from './ui.js';

const chatInput = document.getElementById('chat-input');
const chatBox = document.getElementById('chat-box');

export function handleNewChat() {
    const newId = `conv_${Date.now()}`;
    const newConversation = { id: newId, title: "新規チャット", history: [], isPinned: false };
    addConversation(newConversation);
    setCurrentConversationId(newId);
    saveAndRerender();
}

export function handleHistoryItemClick(e) {
    const li = e.target.closest('.history-item');
    if (!li) return;

    const target = e.target;
    const handler = target.dataset.clickHandler || target.closest('[data-click-handler]')?.dataset.clickHandler;
    const id = target.dataset.id || target.closest('[data-id]')?.dataset.id;

    if (handler === 'showDropdown') {
        e.stopPropagation();
        showDropdownMenu(target.closest('.more-btn'), id);
    } else if (handler === 'loadConversation' && id !== currentConversationId) {
        setCurrentConversationId(id);
        renderHistoryList();
    }
}

// ### 修正箇所 ###
// この関数全体を、元の安定したロジックに復元
export async function handleFormSubmit(e) {
    e.preventDefault();
    if (isGenerating) return;

    const question = chatInput.value.trim();
    if (!question) return;

    setGeneratingStatus(true);
    chatInput.disabled = true;

    const currentConv = findConversation(currentConversationId);
    currentConv.history.push({ role: 'user', content: question });
    addChatMessage(question, 'user');

    if (currentConv.title === "新規チャット") {
        currentConv.title = question.substring(0, 30);
        // タイトル変更をすぐにリストに反映
        renderHistoryList();
    }

    chatInput.value = '';
    chatInput.style.height = 'auto';

    const assistantMessageElement = addChatMessage('', 'assistant');
    const contentP = assistantMessageElement.querySelector('p');
    contentP.classList.add('blinking-cursor'); // 点滅カーソルをCSSクラスで制御

    let fullAnswer = '';

    try {
        const historyForApi = currentConv.history.slice(0, -1);
        const reader = await fetchStreamedChat(question, historyForApi);

        let buffer = '';
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += value;
            let boundary = buffer.indexOf('\n\n');
            while (boundary !== -1) {
                const message = buffer.substring(0, boundary);
                buffer = buffer.substring(boundary + 2);

                if (message.startsWith('event: token')) {
                    const dataStr = message.split('data: ')[1];
                    if (dataStr) {
                        const data = JSON.parse(dataStr);
                        fullAnswer += data.content;
                        contentP.innerHTML = marked.parse(fullAnswer);
                    }
                } else if (message.startsWith('event: sources')) {
                    const dataStr = message.split('data: ')[1];
                    if (dataStr) {
                        const sources = JSON.parse(dataStr);
                        appendSources(assistantMessageElement, sources);
                    }
                } else if (message.startsWith('event: error')) {
                    const errorData = JSON.parse(message.split('data: ')[1]);
                    throw new Error(errorData.detail);
                }
                boundary = buffer.indexOf('\n\n');
            }
            chatBox.scrollTop = chatBox.scrollHeight;
        }

        currentConv.history.push({ role: 'assistant', content: fullAnswer });

    } catch (error) {
        console.error('Streaming Error:', error);
        contentP.innerHTML = `エラーが発生しました: ${error.message}`;
    } finally {
        setGeneratingStatus(false);
        chatInput.disabled = false;
        contentP.classList.remove('blinking-cursor'); // カーソルを削除
        chatInput.focus();
        saveConversations(); // 最後に一度だけ保存
    }
}


export function handleTogglePin(id) {
    const conv = findConversation(id);
    if (conv) {
        conv.isPinned = !conv.isPinned;
        saveAndRerender();
    }
}

export function handleOpenRenameModal(id) {
    openModal('rename', id);
}

export function handleRenameSave() {
    const renameInput = document.getElementById('rename-input');
    const newTitle = renameInput.value.trim();
    if (newTitle && actionTargetId) {
        const conv = findConversation(actionTargetId);
        if (conv) {
            conv.title = newTitle;
            saveAndRerender();
        }
    }
    hideModals();
}

export function handleOpenDeleteModal(id) {
    openModal('delete', id);
}

export function handleDeleteConfirm() {
    if (actionTargetId) {
        const idToDelete = actionTargetId;
        removeConversation(idToDelete);

        if (currentConversationId === idToDelete) {
            if (conversations.length > 0) {
                setCurrentConversationId(conversations[0].id);
            } else {
                handleNewChat();
                return;
            }
        }
        saveAndRerender();
    }
    hideModals();
}

function saveAndRerender() {
    saveConversations();
    renderHistoryList();
}