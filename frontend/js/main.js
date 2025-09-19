import { conversations, loadConversations, saveConversations, currentConversationId, setCurrentConversationId, actionTargetId } from './state.js';
import { renderHistoryList, addChatMessage, hideModals } from './ui.js';
import { handleFormSubmit, handleNewChat, handleHistoryItemClick, handleRenameSave, handleDeleteConfirm } from './handlers.js';

document.addEventListener('DOMContentLoaded', () => {
    // --- DOM要素 ---
    const newChatBtn = document.getElementById('new-chat-btn');
    const chatHistoryList = document.getElementById('chat-history-list');
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const modalOverlay = document.getElementById('modal-overlay');
    const renameSaveBtn = document.getElementById('rename-save-btn');
    const renameCancelBtn = document.getElementById('rename-cancel-btn');
    const deleteConfirmBtn = document.getElementById('delete-confirm-btn');
    const deleteCancelBtn = document.getElementById('delete-cancel-btn');

    // --- 初期化 ---
    function initializeApp() {
        loadConversations();
        if (conversations.length === 0) {
            handleNewChat();
        } else {
            const lastConversation = conversations[0];
            setCurrentConversationId(lastConversation.id);
            renderHistoryList();
        }
        addEventListeners();
    }

    // --- イベントリスナー ---
    function addEventListeners() {
        newChatBtn.addEventListener('click', handleNewChat);
        chatForm.addEventListener('submit', handleFormSubmit);
        chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                e.preventDefault();
                handleFormSubmit(e);
            }
        });
        chatInput.addEventListener('input', () => {
            chatInput.style.height = 'auto';
            chatInput.style.height = `${chatInput.scrollHeight}px`;
        });

        chatHistoryList.addEventListener('click', handleHistoryItemClick);

        renameSaveBtn.addEventListener('click', handleRenameSave);
        renameCancelBtn.addEventListener('click', hideModals);
        deleteConfirmBtn.addEventListener('click', handleDeleteConfirm);
        deleteCancelBtn.addEventListener('click', hideModals);
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) hideModals();
        });
    }

    initializeApp();
});