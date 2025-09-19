export let conversations = [];
export let currentConversationId = null;
export let actionTargetId = null;
export let isGenerating = false;

export function loadConversations() {
    const stored = localStorage.getItem('chatConversations');
    if (stored) {
        conversations = JSON.parse(stored);
    }
}

export function saveConversations() {
    localStorage.setItem('chatConversations', JSON.stringify(conversations));
}

export function setCurrentConversationId(id) {
    currentConversationId = id;
}

export function setActionTargetId(id) {
    actionTargetId = id;
}

export function setGeneratingStatus(status) {
    isGenerating = status;
}

export function findConversation(id) {
    return conversations.find(c => c.id === id);
}

export function addConversation(conversation) {
    conversations.unshift(conversation);
}

export function removeConversation(id) {
    conversations = conversations.filter(c => c.id !== id);
}