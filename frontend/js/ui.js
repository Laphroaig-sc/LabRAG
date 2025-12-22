import { conversations, currentConversationId, findConversation, setActionTargetId } from './state.js';
import { handleTogglePin, handleOpenRenameModal, handleOpenDeleteModal } from './handlers.js';

const chatHistoryList = document.getElementById('chat-history-list');
const chatBox = document.getElementById('chat-box');
const modalOverlay = document.getElementById('modal-overlay');
const renameModal = document.getElementById('rename-modal');
const deleteModal = document.getElementById('delete-modal');
const renameInput = document.getElementById('rename-input');

export function renderHistoryList() {
    chatHistoryList.innerHTML = '';
    const sorted = [...conversations].sort((a, b) => (b.isPinned - a.isPinned) || (new Date(b.id.split('_')[1]) - new Date(a.id.split('_')[1])));

    sorted.forEach(conv => {
        const li = document.createElement('li');
        li.className = 'history-item';
        li.dataset.id = conv.id;
        if (conv.id === currentConversationId) {
            li.classList.add('active');
            loadConversationMessages(conv);
        }

        const titleSpan = document.createElement('span');
        titleSpan.className = 'history-item-title';
        titleSpan.textContent = conv.title;
        li.appendChild(titleSpan);

        const moreBtn = createMoreButton(conv.id);
        li.appendChild(moreBtn);

        chatHistoryList.appendChild(li);
    });
}

function createMoreButton(convId) {
    const moreBtn = document.createElement('button');
    moreBtn.className = 'more-btn';
    moreBtn.innerHTML = '<i class="fas fa-ellipsis-h"></i>';
    return moreBtn;
}

export function loadConversationMessages(conversation) {
    chatBox.innerHTML = '';
    if (conversation.history.length === 0) {
        showWelcomeMessage();
    } else {
        conversation.history.forEach(msg => addChatMessage(msg.content, msg.role));
    }
}

function showWelcomeMessage() {
    const welcomeDiv = document.createElement('div');
    welcomeDiv.className = 'welcome-message';
    welcomeDiv.innerHTML = `
        <div class="welcome-icon">
            <i class="fas fa-comments"></i>
        </div>
        <h2>こんにちは！</h2>
        <p>社内の手続きや規則について何でもお聞きください。<br>
        例：「有給の申請方法は？」「会議室の予約方法を教えて」</p>
    `;
    chatBox.appendChild(welcomeDiv);
}

export function addChatMessage(text, role) {
    // ウェルカムメッセージを削除
    const welcomeMessage = chatBox.querySelector('.welcome-message');
    if (welcomeMessage) {
        welcomeMessage.remove();
    }

    const messageElement = document.createElement('div');
    messageElement.classList.add('message', `${role}-message`);

    const p = document.createElement('p');
    if (text) {
        p.innerHTML = marked.parse(text);
    }
    messageElement.appendChild(p);

    chatBox.appendChild(messageElement);
    chatBox.scrollTop = chatBox.scrollHeight;
    return messageElement;
}

// 外部のファイルから利用できるように export を追加
export function appendSources(messageElement, sources) {
    if (!sources || sources.length === 0) return;

    // 既に出典ラッパーがあれば追加しない
    if (messageElement.querySelector('.sources-wrapper')) return;

    const sourcesWrapper = document.createElement('div');
    sourcesWrapper.className = 'sources-wrapper';
    const expander = document.createElement('details');
    expander.className = 'sources-expander';
    const summary = document.createElement('summary');
    summary.textContent = '出典を見る';
    expander.appendChild(summary);

    sources.forEach(source => {
        const sourceP = document.createElement('p');
        sourceP.className = 'source-item';
        const contentPreview = source.content ? `: ${source.content.substring(0, 150)}...` : '';
        sourceP.textContent = `${source.source}${contentPreview}`;
        expander.appendChild(sourceP);
    });
    sourcesWrapper.appendChild(expander);
    messageElement.appendChild(sourcesWrapper);
}

export function showDropdownMenu(button, convId) {
    closeAllDropdowns();
    const menu = createDropdownMenu(convId);
    button.parentElement.appendChild(menu);
    menu.style.display = 'block';
    
    // 次のフレームで show クラスを追加してアニメーションを実行
    requestAnimationFrame(() => {
        menu.classList.add('show');
    });

    setTimeout(() => {
        document.addEventListener('click', closeAllDropdowns, { once: true });
    }, 0);
}

function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu').forEach(menu => menu.remove());
}

function createDropdownMenu(convId) {
    const conv = findConversation(convId);
    const menu = document.createElement('div');
    menu.className = 'dropdown-menu';
    menu.addEventListener('click', e => e.stopPropagation());

    menu.appendChild(createDropdownButton(
        conv.isPinned ? 'fa-solid fa-thumbtack' : 'fa-regular fa-thumbtack',
        conv.isPinned ? '固定解除' : 'ピン留め',
        () => handleTogglePin(convId)
    ));
    menu.appendChild(createDropdownButton('fa-solid fa-pencil', '名前を変更', () => handleOpenRenameModal(convId)));

    const divider = document.createElement('div');
    divider.className = 'dropdown-divider';
    menu.appendChild(divider);

    menu.appendChild(createDropdownButton('fa-solid fa-trash-can', '削除', () => handleOpenDeleteModal(convId)));

    return menu;
}

function createDropdownButton(iconClass, text, onClick) {
    const button = document.createElement('button');
    button.innerHTML = `<i class="${iconClass}" style="width: 20px; text-align: center;"></i> ${text}`;
    button.addEventListener('click', () => {
        onClick();
        closeAllDropdowns();
    });
    return button;
}

export function openModal(type, id) {
    setActionTargetId(id);
    modalOverlay.style.display = 'flex';
    renameModal.style.display = type === 'rename' ? 'block' : 'none';
    deleteModal.style.display = type === 'delete' ? 'block' : 'none';

    if (type === 'rename') {
        const conv = findConversation(id);
        if(conv) {
            renameInput.value = conv.title;
            renameInput.focus();
        }
    }
}

export function hideModals() {
    modalOverlay.style.display = 'none';
    setActionTargetId(null);
}