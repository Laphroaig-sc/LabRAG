document.addEventListener('DOMContentLoaded', () => {
    const API_URL = 'http://127.0.0.1:8000/chat';

    // --- DOM要素 ---
    const newChatBtn = document.getElementById('new-chat-btn');
    const chatHistoryList = document.getElementById('chat-history-list');
    const chatBox = document.getElementById('chat-box');
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const modalOverlay = document.getElementById('modal-overlay');
    const renameModal = document.getElementById('rename-modal');
    const deleteModal = document.getElementById('delete-modal');
    const renameInput = document.getElementById('rename-input');
    const renameSaveBtn = document.getElementById('rename-save-btn');
    const renameCancelBtn = document.getElementById('rename-cancel-btn');
    const deleteConfirmBtn = document.getElementById('delete-confirm-btn');
    const deleteCancelBtn = document.getElementById('delete-cancel-btn');

    // --- アプリケーションの状態管理 ---
    let conversations = [];
    let currentConversationId = null;
    let actionTargetId = null; 
    let isGenerating = false; // 回答生成中フラグ

    // --- 初期化 ---
    loadConversations();
    if (conversations.length === 0) {
        startNewConversation();
    } else {
        loadConversation(conversations[0].id);
    }

    // --- イベントリスナー ---
    newChatBtn.addEventListener('click', startNewConversation);
    chatForm.addEventListener('submit', handleFormSubmit);
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            handleFormSubmit(e);
        }
    });

    renameSaveBtn.addEventListener('click', handleRenameSave);
    renameCancelBtn.addEventListener('click', hideModals);
    deleteConfirmBtn.addEventListener('click', handleDeleteConfirm);
    deleteCancelBtn.addEventListener('click', hideModals);
    modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) hideModals(); });

    // --- 会話管理 ---
    function startNewConversation() {
        const newId = `conv_${Date.now()}`;
        const newConversation = { id: newId, title: "新規チャット", history: [], isPinned: false };
        conversations.unshift(newConversation);
        loadConversation(newId);
        saveConversations();
    }

    function loadConversation(id) {
        const conversation = conversations.find(c => c.id === id);
        if (conversation) {
            currentConversationId = id;
            chatBox.innerHTML = '';
            if (conversation.history.length === 0) {
                addChatMessage('こんにちは！どのようなご用件でしょうか？', 'assistant');
            } else {
                conversation.history.forEach(msg => addChatMessage(msg.content, msg.role));
            }
            renderHistoryList();
        }
    }

    // --- ローカルストレージ連携 ---
    function saveConversations() {
        localStorage.setItem('chatConversations', JSON.stringify(conversations));
    }

    function loadConversations() {
        const stored = localStorage.getItem('chatConversations');
        if (stored) conversations = JSON.parse(stored);
    }

    // --- UI描画 ---
    function renderHistoryList() {
        chatHistoryList.innerHTML = '';
        const sorted = [...conversations].sort((a, b) => (b.isPinned - a.isPinned) || (b.id.split('_')[1] - a.id.split('_')[1]));

        sorted.forEach(conv => {
            const li = document.createElement('li');
            li.className = 'history-item';
            li.dataset.id = conv.id;
            if (conv.id === currentConversationId) li.classList.add('active');

            const titleSpan = document.createElement('span');
            titleSpan.className = 'history-item-title';
            titleSpan.textContent = conv.title;
            li.appendChild(titleSpan);
            
            const moreBtn = document.createElement('button');
            moreBtn.className = 'more-btn';
            moreBtn.innerHTML = '<i class="fas fa-ellipsis-h"></i>';
            moreBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                showDropdownMenu(e.currentTarget, conv.id);
            });
            li.appendChild(moreBtn);
            
            li.addEventListener('click', (e) => {
                if (!e.target.closest('.more-btn')) loadConversation(conv.id);
            });
            chatHistoryList.appendChild(li);
        });
    }

    function addChatMessage(text, role) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', `${role}-message`);
        const p = document.createElement('p');
        p.innerHTML = marked.parse(text);
        messageElement.appendChild(p);
        chatBox.appendChild(messageElement);
        chatBox.scrollTop = chatBox.scrollHeight;
        return messageElement;
    }
    
    // --- ドロップダウンメニューとモーダル関連 ---
    // (showDropdownMenu, createDropdownMenu, 各アクションハンドラは変更なし)
    function showDropdownMenu(button, convId) {
        closeAllDropdowns();
        const menu = createDropdownMenu(convId);
        button.parentElement.appendChild(menu);
        menu.style.display = 'block';
        setTimeout(() => { document.addEventListener('click', closeAllDropdowns, { once: true }); }, 0);
    }
    function closeAllDropdowns() { document.querySelectorAll('.dropdown-menu').forEach(menu => menu.remove()); }
    function createDropdownMenu(convId) {
        const conv = conversations.find(c => c.id === convId);
        const menu = document.createElement('div');
        menu.className = 'dropdown-menu';
        menu.appendChild(createDropdownButton(conv.isPinned ? 'fa-solid fa-thumbtack' : 'fa-light fa-thumbtack', conv.isPinned ? '固定解除' : '固定', () => togglePin(convId)));
        menu.appendChild(createDropdownButton('fa-solid fa-pencil', '名前を変更', () => openRenameModal(convId)));
        menu.appendChild(document.createElement('div')).className = 'dropdown-divider';
        menu.appendChild(createDropdownButton('fa-solid fa-trash-can', '削除', () => openDeleteModal(convId)));
        return menu;
    }
    function createDropdownButton(icon, text, onClick) {
        const button = document.createElement('button');
        button.innerHTML = `<i class="${icon}" style="width: 20px;"></i> ${text}`;
        button.addEventListener('click', (e) => { e.stopPropagation(); closeAllDropdowns(); onClick(); });
        return button;
    }
    function togglePin(id) {
        const conv = conversations.find(c => c.id === id);
        if (conv) { conv.isPinned = !conv.isPinned; saveAndRerender(); }
    }
    function openRenameModal(id) {
        actionTargetId = id;
        const conv = conversations.find(c => c.id === id);
        if(conv) {
            renameInput.value = conv.title;
            modalOverlay.style.display = 'flex';
            renameModal.style.display = 'block';
            deleteModal.style.display = 'none';
            renameInput.focus();
        }
    }
    function handleRenameSave() {
        const newTitle = renameInput.value.trim();
        if (newTitle && actionTargetId) {
            const conv = conversations.find(c => c.id === actionTargetId);
            if(conv) conv.title = newTitle;
            saveAndRerender();
        }
        hideModals();
    }
    function openDeleteModal(id) {
        actionTargetId = id;
        modalOverlay.style.display = 'flex';
        renameModal.style.display = 'none';
        deleteModal.style.display = 'block';
    }
    function handleDeleteConfirm() {
        if (actionTargetId) {
            conversations = conversations.filter(c => c.id !== actionTargetId);
            if (currentConversationId === actionTargetId) {
                if (conversations.length > 0) { loadConversation(conversations[0].id); } 
                else { startNewConversation(); }
            } else { saveAndRerender(); }
        }
        hideModals();
    }
    function hideModals() { modalOverlay.style.display = 'none'; actionTargetId = null; }
    function saveAndRerender() { saveConversations(); renderHistoryList(); }
    
    // --- フォーム送信処理 (ストリーミング対応) ---
    async function handleFormSubmit(e) {
        e.preventDefault();
        if (isGenerating) return;

        const question = chatInput.value.trim();
        if (!question) return;

        isGenerating = true;
        chatInput.disabled = true;
        
        const currentConv = conversations.find(c => c.id === currentConversationId);
        addChatMessage(question, 'user');
        currentConv.history.push({ role: 'user', content: question });

        if (currentConv.title === "新規チャット") {
            currentConv.title = question.substring(0, 30);
            renderHistoryList();
        }
        
        chatInput.value = '';
        chatInput.style.height = 'auto';
        
        const assistantMessageElement = addChatMessage('', 'assistant');
        const contentP = assistantMessageElement.querySelector('p');
        contentP.classList.add('blinking-cursor');
        
        let fullAnswer = '';
        
        try {
            const historyForApi = currentConv.history.slice(0, -1);
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question, chat_history: historyForApi })
            });

            if (!response.body) throw new Error('Streaming response not available.');
            
            const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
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
                        const data = JSON.parse(message.split('data: ')[1]);
                        fullAnswer += data.content;
                        contentP.innerHTML = marked.parse(fullAnswer);
                    } else if (message.startsWith('event: sources')) {
                        const sources = JSON.parse(message.split('data: ')[1]);
                        appendSources(assistantMessageElement, sources);
                    } else if (message.startsWith('event: error')) {
                        const errorData = JSON.parse(message.split('data: ')[1]);
                        throw new Error(errorData.detail);
                    }
                    
                    boundary = buffer.indexOf('\n\n');
                }
                chatBox.scrollTop = chatBox.scrollHeight;
            }
            
            currentConv.history.push({ role: 'assistant', content: fullAnswer });
            saveConversations();

        } catch (error) {
            contentP.innerHTML = `エラー: ${error.message}`;
        } finally {
            isGenerating = false;
            chatInput.disabled = false;
            contentP.classList.remove('blinking-cursor');
            chatInput.focus();
        }
    }
    
    function appendSources(messageElement, sources) {
        if (!sources || sources.length === 0) return;

        const sourcesWrapper = document.createElement('div');
        sourcesWrapper.style.marginTop = '15px';
        const expander = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = '出典を見る';
        summary.style.cursor = 'pointer';
        summary.style.fontSize = '0.9em';
        summary.style.fontWeight = '500';
        expander.appendChild(summary);

        sources.forEach(source => {
            const sourceP = document.createElement('p');
            sourceP.style.fontSize = '0.85em';
            sourceP.style.borderLeft = '3px solid var(--border-color)';
            sourceP.style.paddingLeft = '10px';
            sourceP.style.margin = '8px 0';
            sourceP.style.whiteSpace = 'pre-wrap';
            sourceP.textContent = `${source.source}:\n${source.content.substring(0, 150)}...`;
            expander.appendChild(sourceP);
        });
        messageElement.appendChild(sourcesWrapper);
    }
    
    chatInput.addEventListener('input', () => {
        chatInput.style.height = 'auto';
        chatInput.style.height = `${chatInput.scrollHeight}px`;
    });
});