'use client';


import React, { useState, useEffect, useRef, useMemo } from 'react';
import { api } from '@/lib/api';
import { compressImageIfNeeded } from '@/lib/imageCompress';
import {
  openProxiedDocument as openDocumentInline,
  downloadProxiedDocument as downloadDocumentFile,
} from '@/lib/fileProxy';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ChatVideoPlayer } from '@/components/chat/ChatVideoPlayer';
import { formatDateTime, getInitials, formatFileSize } from '@/lib/utils';
import {
  MessageSquare,
  Send,
  Users,
  User,
  Search,
  Plus,
  Hash,
  Check,
  CheckCheck,
  UserPlus,
  LogOut,
  Sparkles,
  Paperclip,
  Image as ImageIcon,
  Film,
  Music,
  FileText,
  File as FileIcon,
  Download,
  ExternalLink,
  X,
  Loader2,
  ArrowLeft,
  Smile,
  CornerUpLeft,
  Copy,
  Pencil,
  Trash2,
  MoreVertical,
  Ban,
  Pin,
  PinOff,
  Forward,
  Info,
  Globe,
  Play,
  ChevronRight,
  Mail,
  Building,
  Link as LinkIcon,
  FolderOpen,
  ShieldAlert,
  Lock,
  Eye,
} from 'lucide-react';
import { WhatsAppEmojiPicker } from '@/components/chat/WhatsAppEmojiPicker';
import { WhatsAppReactionsModal } from '@/components/chat/WhatsAppReactionsModal';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

function formatWhatsAppTime(dateString: string | Date | null | undefined): string {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatConversationTime(dateString: string | Date | null | undefined): string {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today.getTime() - msgDay.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return formatWhatsAppTime(d);
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays < 7) {
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  }
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function formatChatDateBadge(dateString: string | Date | null | undefined): string {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today.getTime() - msgDay.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

interface ParsedAttachment {
  url: string;
  name: string;
  size?: number;
  mime?: string;
  type: 'image' | 'video' | 'audio' | 'pdf' | 'file';
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv', '3gp', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'weba']);

function detectAttachmentType(fileName: string, mime?: string): ParsedAttachment['type'] {
  const parts = fileName.split('.');
  const ext = parts.length > 1 ? (parts.pop() || '').toLowerCase() : '';

  if (ext) {
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (VIDEO_EXTS.has(ext)) return 'video';
    if (AUDIO_EXTS.has(ext)) return 'audio';
    if (ext === 'pdf') return 'pdf';
    return 'file';
  }

  if (mime?.startsWith('image/')) return 'image';
  if (mime?.startsWith('video/')) return 'video';
  if (mime?.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  return 'file';
}

function parseAttachment(raw: string | null | undefined): ParsedAttachment | null {
  if (!raw) return null;
  let url = raw;
  let name = '';
  let size: number | undefined;
  let mime: string | undefined;

  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.url) {
      url = parsed.url;
      name = parsed.name || '';
      size = parsed.size;
      mime = parsed.mime;
    }
  } catch {
    // raw URL string
  }

  if (!name) {
    const segments = url.split('/');
    const last = segments[segments.length - 1] || 'attachment';
    name = decodeURIComponent(last.split('?')[0]);
  }

  const type = detectAttachmentType(name, mime);

  return { url, name, size, mime, type };
}

function renderMessageWithLinks(content: string | null | undefined) {
  if (!content) return null;
  const urlRegex = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
  const parts = content.split(urlRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const href = part.startsWith('http') ? part : `https://${part}`;
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="underline underline-offset-2 font-medium break-all !text-[#0284C7] dark:!text-[#38BDF8] hover:opacity-80"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function getMessageSnippet(msg: any): string {
  if (!msg) return '';
  if (msg.attachmentUrl) {
    const parsed = parseAttachment(msg.attachmentUrl);
    if (parsed) {
      const attName = parsed.name || 'File';
      if (parsed.type === 'image') {
        return `📷 Photo${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
      }
      if (parsed.type === 'video') {
        return `🎬 Video${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
      }
      return `📎 ${attName}${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
    }
    return `📎 Attachment${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
  }
  return msg.content || '';
}

function getDocTypeDetails(fileName: string, mime?: string) {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf' || mime === 'application/pdf') {
    return { label: 'PDF', color: 'bg-rose-500/15 text-rose-400 border-rose-500/30' };
  }
  if (['doc', 'docx'].includes(ext)) {
    return { label: 'DOC', color: 'bg-sky-500/15 text-sky-400 border-sky-500/30' };
  }
  if (['xls', 'xlsx', 'csv'].includes(ext)) {
    return { label: 'XLS', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return { label: 'ZIP', color: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
  }
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) {
    return { label: 'AUDIO', color: 'bg-purple-500/15 text-purple-400 border-purple-500/30' };
  }
  if (['js', 'ts', 'jsx', 'tsx', 'py', 'json', 'html', 'css', 'sql'].includes(ext)) {
    return { label: ext.toUpperCase(), color: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' };
  }
  return { label: ext.toUpperCase() || 'FILE', color: 'bg-slate-800 text-slate-300 border-slate-700' };
}

export default function ChatPage() {
  const { user, isAdmin, isSuperAdmin, isSupervisor, hasPermission } = useAuth();
  const canCreateGroupChat = isAdmin || isSuperAdmin || isSupervisor || hasPermission('create_group_chats');
  const isDeptSupervisor = !isAdmin && !isSuperAdmin && isSupervisor;
  const userDeptLower = (user?.department || '').trim().toLowerCase();
  const { socket, isConnected, isUserOnline } = useSocket();
  const { success, error: toastError } = useToast();
  const [typingUser, setTypingUser] = useState<string | null>(null);

  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<any | null>(null);
  const activeConversationRef = useRef<any>(activeConversation);
  const messagesCacheRef = useRef<Record<string, any[]>>({});
  useEffect(() => {
    activeConversationRef.current = activeConversation;
  }, [activeConversation]);

  // Helper to select a conversation, keep window tracking updated, and sync URL
  const selectConversation = (conv: any) => {
    setActiveConversation(conv);
    setActiveActionMenu(null);
    setActiveReactionPicker(null);
    if (conv?.id) {
      const rawCached = messagesCacheRef.current[conv.id];
      const cachedMsgs = rawCached
        ? rawCached.filter((m) => !m.conversationId || m.conversationId === conv.id)
        : undefined;
      setMessages(cachedMsgs || []);
      setLoadingMessages(!cachedMsgs);
      if (typeof window !== 'undefined') {
        (window as any).__ACTIVE_CHAT_ID = conv.id;
        const newUrl = `${window.location.pathname}?c=${conv.id}`;
        window.history.replaceState(null, '', newUrl);
      }
      // Reset unread count for this conversation in the local list
      setConversations((prev) =>
        prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
      );
    } else {
      setMessages([]);
      setLoadingMessages(false);
      if (typeof window !== 'undefined') {
        (window as any).__ACTIVE_CHAT_ID = null;
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined') {
        (window as any).__ACTIVE_CHAT_ID = null;
      }
    };
  }, []);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [msgPage, setMsgPage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const feedScrollRef = useRef<HTMLDivElement>(null);

  // WhatsApp Tab filter: 'ALL' | 'UNREAD' | 'GROUP'
  const [activeTab, setActiveTab] = useState<'ALL' | 'UNREAD' | 'GROUP'>('ALL');
  const [searchFilter, setSearchFilter] = useState('');
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({});

  // WhatsApp in-conversation search state
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');

  // All team members (all colleagues in workspace)
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);

  // Group Chat Modal State
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupTitleError, setGroupTitleError] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // View / Manage Members Modal State
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [isAddMemberMode, setIsAddMemberMode] = useState(false);
  const [addMemberIds, setAddMemberIds] = useState<string[]>([]);
  const [addingMembers, setAddingMembers] = useState(false);
  const [leavingGroup, setLeavingGroup] = useState(false);

  // Attachment & preview state
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedPreview, setStagedPreview] = useState<string | null>(null);

  // Pin & Forward Message State
  const [togglingPinId, setTogglingPinId] = useState<string | null>(null);
  const [forwardModal, setForwardModal] = useState<{ isOpen: boolean; message: any | null }>({
    isOpen: false,
    message: null,
  });
  const [forwardTargetIds, setForwardTargetIds] = useState<string[]>([]);
  const [forwardSearch, setForwardSearch] = useState('');
  const [forwarding, setForwarding] = useState(false);

  const [activePinnedIndex, setActivePinnedIndex] = useState(0);

  // WhatsApp Contact / Group Info & Media Drawer State
  const [isInfoDrawerOpen, setIsInfoDrawerOpen] = useState(false);
  const [infoTab, setInfoTab] = useState<'MEDIA' | 'DOCS' | 'LINKS' | 'PINNED' | 'MEMBERS'>('MEDIA');
  const [historyMediaMessages, setHistoryMediaMessages] = useState<any[]>([]);
  const [loadingHistoryMedia, setLoadingHistoryMedia] = useState(false);
  const [drawerMemberSearch, setDrawerMemberSearch] = useState('');

  // Toggle Message Pin
  const handleTogglePin = async (messageId: string) => {
    if (!activeConversation) return;
    const targetMsg = messages.find((m) => m.id === messageId);
    if (targetMsg?.isPinned) {
      const canUnpin = targetMsg.pinnedById ? targetMsg.pinnedById === user?.id : (isAdmin || isSuperAdmin);
      if (!canUnpin) {
        toastError('Only the person who pinned this message can unpin it');
        return;
      }
    }
    try {
      setTogglingPinId(messageId);
      const res: any = await api.conversations.togglePin(activeConversation.id, messageId);
      const isPinned = typeof res?.isPinned === 'boolean'
        ? res.isPinned
        : typeof res?.data?.isPinned === 'boolean'
        ? res.data.isPinned
        : true;
      const updatedMsg = res?.message || res?.data?.message;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                ...(updatedMsg || {}),
                isPinned: Boolean(isPinned),
                pinnedAt: isPinned ? (updatedMsg?.pinnedAt || new Date().toISOString()) : null,
                pinnedById: isPinned ? (updatedMsg?.pinnedById || user?.id) : null,
              }
            : m
        )
      );
      success(isPinned ? 'Message pinned to conversation' : 'Message unpinned');
      setActiveActionMenu(null);
    } catch (err: any) {
      toastError(err.message || 'Failed to update pin');
    } finally {
      setTogglingPinId(null);
    }
  };

  // Submit Forward Message
  const handleForwardMessage = async () => {
    if (!activeConversation || !forwardModal.message || forwardTargetIds.length === 0) return;
    try {
      setForwarding(true);
      const res: any = await api.conversations.forward(activeConversation.id, {
        messageId: forwardModal.message.id,
        targetConversationIds: forwardTargetIds,
      });

      const createdMessages: any[] = res?.messages || res?.data?.messages || [];
      if (forwardTargetIds.includes(activeConversation.id) && createdMessages.length > 0) {
        const currentTargetMsg = createdMessages.find(
          (m: any) => m.conversationId === activeConversation.id
        );
        if (currentTargetMsg) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === currentTargetMsg.id)) return prev;
            return [...prev, currentTargetMsg];
          });
        }
      }

      success(`Forwarded to ${forwardTargetIds.length} chat${forwardTargetIds.length === 1 ? '' : 's'}`);
      setForwardModal({ isOpen: false, message: null });
      setForwardTargetIds([]);
      setForwardSearch('');
    } catch (err: any) {
      toastError(err.message || 'Failed to forward message');
    } finally {
      setForwarding(false);
    }
  };

  // Fetch media, docs, and links for active conversation when info drawer is opened
  useEffect(() => {
    if (!activeConversation?.id || !isInfoDrawerOpen) return;
    let isCancelled = false;

    const fetchMedia = async () => {
      try {
        setLoadingHistoryMedia(true);
        const res: any = await api.conversations.getMedia(activeConversation.id);
        if (!isCancelled) {
          const list = res?.messages || res?.data?.messages || [];
          setHistoryMediaMessages(list);
        }
      } catch (err) {
        console.error('Failed to load conversation media:', err);
      } finally {
        if (!isCancelled) setLoadingHistoryMedia(false);
      }
    };

    fetchMedia();

    return () => {
      isCancelled = true;
    };
  }, [activeConversation?.id, isInfoDrawerOpen]);

  // Combined media items (history + real-time in active state)
  const allMediaMessages = useMemo(() => {
    const map = new Map<string, any>();
    for (const m of historyMediaMessages) {
      if (m?.id && !m.isDeleted) map.set(m.id, m);
    }
    for (const m of messages) {
      if (m?.id && !m.isDeleted) {
        if (m.attachmentUrl || (m.content && m.content.includes('http'))) {
          map.set(m.id, m);
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [historyMediaMessages, messages]);

  const mediaItems = useMemo(() => {
    const list: Array<{ messageId: string; attachment: ParsedAttachment; createdAt: string; sender: any }> = [];
    for (const m of allMediaMessages) {
      const att = parseAttachment(m.attachmentUrl);
      if (att && (att.type === 'image' || att.type === 'video')) {
        list.push({ messageId: m.id, attachment: att, createdAt: m.createdAt, sender: m.sender });
      }
    }
    return list;
  }, [allMediaMessages]);

  const docItems = useMemo(() => {
    const list: Array<{ messageId: string; attachment: ParsedAttachment; createdAt: string; sender: any }> = [];
    for (const m of allMediaMessages) {
      const att = parseAttachment(m.attachmentUrl);
      if (att && (att.type === 'pdf' || att.type === 'file' || att.type === 'audio')) {
        list.push({ messageId: m.id, attachment: att, createdAt: m.createdAt, sender: m.sender });
      }
    }
    return list;
  }, [allMediaMessages]);

  const linkItems = useMemo(() => {
    const list: Array<{ messageId: string; url: string; domain: string; snippet: string; createdAt: string; sender: any }> = [];
    const urlRegex = /(https?:\/\/[^\s]+)/gi;
    for (const m of allMediaMessages) {
      if (!m.content) continue;
      const matches = m.content.match(urlRegex);
      if (matches) {
        for (const url of matches) {
          try {
            const cleanUrl = url.replace(/[.,;!?)]+$/, '');
            const parsed = new URL(cleanUrl);
            list.push({
              messageId: m.id,
              url: cleanUrl,
              domain: parsed.hostname.replace(/^www\./, ''),
              snippet: m.content,
              createdAt: m.createdAt,
              sender: m.sender,
            });
          } catch {
            // invalid URL
          }
        }
      }
    }
    return list;
  }, [allMediaMessages]);

  const pinnedItems = useMemo(() => {
    return messages.filter((m) => m.isPinned && !m.isDeleted);
  }, [messages]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeImagePreview, setActiveImagePreview] = useState<{ url: string; name: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // WhatsApp Features State: Reply, Reaction, Edit, Delete
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [editingMessage, setEditingMessage] = useState<any | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; message: any | null }>({
    isOpen: false,
    message: null,
  });
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [activeReactionPicker, setActiveReactionPicker] = useState<string | null>(null);
  const [activeActionMenu, setActiveActionMenu] = useState<string | null>(null);
  const [activeMobileActionMsgId, setActiveMobileActionMsgId] = useState<string | null>(null);
  const [actionMenuDirection, setActionMenuDirection] = useState<'down' | 'up'>('down');
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  // Full WhatsApp Emoji Picker & Reactions States
  const [isInputEmojiPickerOpen, setIsInputEmojiPickerOpen] = useState(false);
  const [fullReactionPickerMessageId, setFullReactionPickerMessageId] = useState<string | null>(null);
  const [reactionsModalMessage, setReactionsModalMessage] = useState<any | null>(null);
  const messageInputRef = useRef<HTMLInputElement>(null);
  const mobileEmojiDrawerRef = useRef<HTMLDivElement>(null);
  const desktopEmojiPopoverRef = useRef<HTMLDivElement>(null);

  // Keep reactionsModalMessage in sync with latest message state for live reactions
  const activeReactionsMessage = useMemo(() => {
    if (!reactionsModalMessage) return null;
    return messages.find((m) => m.id === reactionsModalMessage.id) || reactionsModalMessage;
  }, [messages, reactionsModalMessage]);

  // Insert emoji at current cursor position in message input and preserve focus
  const handleInputEmojiSelect = (emoji: string) => {
    const input = messageInputRef.current;
    if (!input) {
      setNewMessage((prev) => prev + emoji);
      return;
    }
    const start = input.selectionStart ?? newMessage.length;
    const end = input.selectionEnd ?? newMessage.length;
    const nextVal = newMessage.substring(0, start) + emoji + newMessage.substring(end);
    setNewMessage(nextVal);
    const nextCursor = start + emoji.length;
    if (typeof window !== 'undefined' && window.innerWidth >= 640) {
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(nextCursor, nextCursor);
      }, 0);
    }
  };

  const scrollToMessage = (msgId: string) => {
    const el = document.getElementById(`msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMessageId(msgId);
      setTimeout(() => {
        setHighlightedMessageId((curr) => (curr === msgId ? null : curr));
      }, 2000);
    }
  };

  const getGroupedReactions = (reactions: any[] = []) => {
    const map = new Map<string, { count: number; users: string[]; hasReacted: boolean }>();
    for (const r of reactions) {
      const existing = map.get(r.emoji) || { count: 0, users: [], hasReacted: false };
      existing.count += 1;
      const userName = r.user?.fullName || (r.userId === user?.id ? 'You' : 'User');
      if (!existing.users.includes(userName)) {
        existing.users.push(userName);
      }
      if (r.userId === user?.id) {
        existing.hasReacted = true;
      }
      map.set(r.emoji, existing);
    }
    return Array.from(map.entries()).map(([emoji, data]) => ({ emoji, ...data }));
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    if (!activeConversation?.id) return;
    try {
      // Optimistic update
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          const currentReactions = m.reactions || [];
          const existingIdx = currentReactions.findIndex((r: any) => r.userId === user?.id);
          let newReactions = [...currentReactions];
          if (existingIdx >= 0) {
            if (newReactions[existingIdx].emoji === emoji) {
              // toggle off
              newReactions.splice(existingIdx, 1);
            } else {
              // change emoji
              newReactions[existingIdx] = {
                ...newReactions[existingIdx],
                emoji,
              };
            }
          } else {
            // add new
            newReactions.push({
              id: 'temp-' + Date.now(),
              messageId,
              userId: user?.id,
              emoji,
              user: {
                id: user?.id,
                fullName: user?.fullName,
                avatarUrl: user?.avatarUrl,
              },
            });
          }
          return { ...m, reactions: newReactions };
        })
      );

      const res = await api.conversations.react(activeConversation.id, messageId, emoji);
      if (res?.reactions) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions } : m))
        );
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to update reaction');
    }
  };

  const handleDeleteMessage = async (mode: 'for_me' | 'for_everyone') => {
    if (!activeConversation?.id || !deleteModal.message) return;
    const msgId = deleteModal.message.id;
    try {
      setDeletingMessage(true);
      await api.conversations.deleteMessage(activeConversation.id, msgId, mode);

      if (mode === 'for_me') {
        setMessages((prev) => prev.filter((m) => m.id !== msgId));
        success('Message deleted for you');
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...m, isDeleted: true, content: 'This message was deleted', attachmentUrl: null, reactions: [] }
              : m
          )
        );
        success('Message deleted for everyone');
      }
      setDeleteModal({ isOpen: false, message: null });
    } catch (err: any) {
      toastError(err.message || 'Failed to delete message');
    } finally {
      setDeletingMessage(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const targetNode = e.target as Node | null;
      const target = e.target as HTMLElement | null;
      if (
        (targetNode && mobileEmojiDrawerRef.current?.contains(targetNode)) ||
        (targetNode && desktopEmojiPopoverRef.current?.contains(targetNode)) ||
        target?.closest?.('.chat-action-menu') ||
        target?.closest?.('.chat-reaction-picker') ||
        target?.closest?.('.chat-action-trigger') ||
        target?.closest?.('.emoji-picker-trigger') ||
        target?.closest?.('.mobile-emoji-drawer') ||
        target?.closest?.('.desktop-emoji-popover') ||
        target?.closest?.('.EmojiPickerReact')
      ) {
        return;
      }
      setActiveActionMenu(null);
      setActiveReactionPicker(null);
      setActiveMobileActionMsgId(null);
      setIsInputEmojiPickerOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load conversations & team members
  const fetchData = async (silent = false) => {
    try {
      if (!silent) {
        setLoadingConversations(true);
        setLoadingTeam(true);
      }
      setLoadError(null);

      const [convRes, userRes] = await Promise.all([
        api.conversations.list(),
        api.users.selectList(),
      ]);

      const convs = convRes.conversations || [];
      const members = (userRes.users || []).filter((u: any) => u.id !== user?.id);

      setConversations(convs);
      setTeamMembers(members);
      if (typeof window !== 'undefined' && user?.id) {
        try {
          sessionStorage.setItem(`hros_chat_convs_${user.id}`, JSON.stringify(convs));
          sessionStorage.setItem(`hros_chat_team_${user.id}`, JSON.stringify(members));
        } catch {}
      }

      // Check URL query parameters for ?c=convId or ?userId=targetId
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const targetConvId = urlParams?.get('c') || urlParams?.get('conversationId');
      const targetUserId = urlParams?.get('userId');

      if (targetConvId) {
        const found = convs.find((c: any) => c.id === targetConvId);
        if (found) {
          selectConversation(found);
          return;
        }
      }

      if (targetUserId) {
        const targetMember = members.find((m: any) => m.id === targetUserId);
        if (targetMember) {
          openDirectWithUser(targetMember, convs);
          return;
        }
      }
    } catch (err: any) {
      console.error('Failed to load chat data', err);
      if (!silent) {
        setLoadError(err?.message || 'Unable to load team members and conversations.');
      }
    } finally {
      if (!silent) {
        setLoadingConversations(false);
        setLoadingTeam(false);
      }
    }
  };

  useEffect(() => {
    if (user?.id) {
      let hasCached = false;
      if (typeof window !== 'undefined') {
        try {
          const cachedConvs = sessionStorage.getItem(`hros_chat_convs_${user.id}`);
          const cachedTeam = sessionStorage.getItem(`hros_chat_team_${user.id}`);
          if (cachedConvs && cachedTeam) {
            setConversations(JSON.parse(cachedConvs));
            setTeamMembers(JSON.parse(cachedTeam));
            setLoadingConversations(false);
            setLoadingTeam(false);
            hasCached = true;
          }
        } catch {}
      }
      fetchData(hasCached);
    }
  }, [user?.id]);

  // Request a fresh online presence list whenever entering /chat with an active socket
  useEffect(() => {
    if (socket && isConnected) {
      socket.emit('get_online_users');
    }
  }, [socket, isConnected]);

  // Refresh conversations on mobile/tab resume and poll when WebSocket is disconnected
  useEffect(() => {
    if (!user?.id) return;

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchData(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    let convPollTimer: ReturnType<typeof setInterval> | null = null;
    if (!isConnected) {
      convPollTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          fetchData(true);
        }
      }, 5000);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (convPollTimer) clearInterval(convPollTimer);
    };
  }, [user?.id, isConnected]);

  // Open direct chat directly with a colleague without modal
  const openDirectWithUser = async (targetUser: any, currentConvs = conversations) => {
    // 1. Check if conversation already exists
    const existing = currentConvs.find(
      (c) => c && c.type === 'DIRECT' && c.memberships?.some((m: any) => m.userId === targetUser.id)
    );

    if (existing) {
      selectConversation(existing);
      return;
    }

    // 2. Otherwise get or create via API
    try {
      setLoadingMessages(true);
      const res = await api.conversations.getOrCreateDirect(targetUser.id);
      const newConv = res.conversation;

      setConversations((prev) => {
        if (prev.some((c) => c.id === newConv.id)) return prev;
        return [newConv, ...prev];
      });
      selectConversation(newConv);
    } catch (err: any) {
      toastError(err.message || 'Failed to open direct chat');
    } finally {
      setLoadingMessages(false);
    }
  };

  // Fetch messages when active conversation changes
  useEffect(() => {
    if (!activeConversation?.id) return;
    const targetConvId = activeConversation.id;
    let isCancelled = false;

    const fetchMessages = async () => {
      try {
        if (!messagesCacheRef.current[targetConvId]) {
          setLoadingMessages(true);
        }
        setMsgPage(1);
        setHasMoreMessages(false);
        const res = await api.conversations.getMessages(targetConvId, 1, 30);
        if (isCancelled || activeConversationRef.current?.id !== targetConvId) return;
        const loadedMsgs = (res.messages || []).filter(
          (m: any) => !m.conversationId || m.conversationId === targetConvId
        );
        messagesCacheRef.current[targetConvId] = loadedMsgs;
        setMessages(loadedMsgs);
        setHasMoreMessages((res.pagination?.page || 1) < (res.pagination?.pages || 1));

        // Join room in Socket.IO and mark messages as seen
        if (socket && isConnected) {
          socket.emit('join_conversation', targetConvId);
          socket.emit('mark_seen', { conversationId: targetConvId });
        }
        api.conversations
          .markAsRead(targetConvId)
          .then(() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('hros_chat_read', { detail: { conversationId: targetConvId } })
              );
            }
          })
          .catch(() => {});
      } catch (err: any) {
        if (!isCancelled) {
          toastError(err.message || 'Failed to load messages');
        }
      } finally {
        if (!isCancelled) {
          setLoadingMessages(false);
        }
      }
    };

    fetchMessages();

    // Polling fallback when Socket.IO is unavailable (e.g., Vercel serverless)
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    if (!isConnected) {
      pollTimer = setInterval(async () => {
        if (isCancelled) return;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        try {
          const res = await api.conversations.getMessages(targetConvId);
          if (isCancelled) return;
          const incoming = res.messages || [];
          messagesCacheRef.current[targetConvId] = incoming;
          setMessages((prev) => {
            if (
              prev.length === incoming.length &&
              prev[prev.length - 1]?.id === incoming[incoming.length - 1]?.id &&
              prev[prev.length - 1]?.updatedAt === incoming[incoming.length - 1]?.updatedAt &&
              prev[prev.length - 1]?.isSeen === incoming[incoming.length - 1]?.isSeen
            ) {
              return prev;
            }
            return incoming;
          });
          api.conversations
          .markAsRead(targetConvId)
          .then(() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('hros_chat_read', { detail: { conversationId: targetConvId } })
              );
            }
          })
          .catch(() => {});
        } catch {
          // ignore transient poll errors
        }
      }, 3000);
    }

    return () => {
      isCancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (socket && isConnected) {
        socket.emit('leave_conversation', targetConvId);
      }
    };
  }, [activeConversation?.id, socket, isConnected]);

  // Mark messages as seen when user returns/focuses the tab while viewing an active conversation
  useEffect(() => {
    if (!activeConversation?.id) return;

    const markVisibleConversationRead = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const convId = activeConversationRef.current?.id || activeConversation.id;
      if (!convId) return;

      if (socket && isConnected) {
        socket.emit('mark_seen', { conversationId: convId });
      }
      api.conversations
        .markAsRead(convId)
        .then(() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('hros_chat_read', { detail: { conversationId: convId } }));
          }
        })
        .catch(() => {});
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)));
    };

    document.addEventListener('visibilitychange', markVisibleConversationRead);
    window.addEventListener('focus', markVisibleConversationRead);

    return () => {
      document.removeEventListener('visibilitychange', markVisibleConversationRead);
      window.removeEventListener('focus', markVisibleConversationRead);
    };
  }, [activeConversation?.id, socket, isConnected]);

  // Keep sidebar conversation last-message read tick synced with active chat messages
  useEffect(() => {
    const targetConvId = activeConversation?.id;
    if (!targetConvId || messages.length === 0) return;
    if (activeConversationRef.current?.id && activeConversationRef.current.id !== targetConvId) return;
    const latest = messages[messages.length - 1];
    if (!latest || latest.conversationId !== targetConvId) return;
    const scopedMessages = messages.filter((m) => m.conversationId === targetConvId);
    if (scopedMessages.length === 0) return;
    messagesCacheRef.current[targetConvId] = scopedMessages;
    setConversations((prev) => {
      let changed = false;
      const next = prev.map((c) => {
        if (c.id !== targetConvId) return c;
        const prevLatest = c.messages?.[0];
        if (
          prevLatest &&
          prevLatest.id === latest.id &&
          Boolean(prevLatest.isSeen) === Boolean(latest.isSeen) &&
          prevLatest.content === latest.content
        ) {
          return c;
        }
        changed = true;
        return {
          ...c,
          messages: [latest],
        };
      });
      return changed ? next : prev;
    });
  }, [messages, activeConversation?.id]);

  // Listen for live messages and conversation updates from Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg: any) => {
      const isCurrent = msg.conversationId === activeConversation?.id;
      if (isCurrent) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        // Since user is inside this conversation and tab is visible, acknowledge on server to mark read and seen
        const isTabVisible = typeof document === 'undefined' || document.visibilityState === 'visible';
        if (msg.senderId !== user?.id && isTabVisible) {
          socket.emit('mark_seen', { conversationId: msg.conversationId });
          api.conversations
            .markAsRead(msg.conversationId)
            .then(() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('hros_chat_read', { detail: { conversationId: msg.conversationId } })
                );
              }
            })
            .catch(() => {});
        }
      }
      // Update snippet & unread count in conversation list
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === msg.conversationId);
        if (!exists) {
          fetchData();
          return prev;
        }
        return prev.map((c) => {
          if (c.id === msg.conversationId) {
            const currentUnread = c.unreadCount || 0;
            return {
              ...c,
              messages: [msg],
              updatedAt: new Date(),
              unreadCount: isCurrent ? 0 : currentUnread + 1,
            };
          }
          return c;
        });
      });
    };

    const handleChatNotification = (data: any) => {
      // Re-order or refresh conversation snippet if received via chat_notification
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === data.conversationId) {
            const isCurrent = data.conversationId === activeConversation?.id;
            return {
              ...c,
              updatedAt: new Date(),
              unreadCount: isCurrent ? 0 : (c.unreadCount || 0) + 1,
            };
          }
          return c;
        })
      );
    };

    const handleNewConversation = () => {
      fetchData();
    };

    const handleMembersUpdated = (data: any) => {
      if (data.conversationId === activeConversation?.id) {
        fetchData();
      }
    };

    const handleMessagesSeen = (data: { conversationId: string; readerId: string }) => {
      if (data.readerId === user?.id) return;
      // Mark all sent messages in this active conversation as seen (blue ticks)
      if (data.conversationId === activeConversation?.id) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.senderId === user?.id) {
              return { ...m, isSeen: true };
            }
            return m;
          })
        );
      }
      // Also update the last message in conversations list if sent by me
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === data.conversationId && c.messages?.[0]?.senderId === user?.id) {
            return {
              ...c,
              messages: [{ ...c.messages[0], isSeen: true }],
            };
          }
          return c;
        })
      );
    };

    let typingTimeout: any;
    const handleUserTyping = (data: { conversationId: string; fullName: string; isTyping: boolean }) => {
      if (data.conversationId === activeConversation?.id) {
        if (data.isTyping) {
          setTypingUser(data.fullName);
          clearTimeout(typingTimeout);
          typingTimeout = setTimeout(() => setTypingUser(null), 3000);
        } else {
          setTypingUser(null);
        }
      }
    };

    const handleReactionUpdated = (data: { messageId: string; reactions: any[] }) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === data.messageId ? { ...m, reactions: data.reactions } : m))
      );
    };

    const handleMessageEdited = (updatedMsg: any) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === updatedMsg.id ? { ...m, ...updatedMsg } : m))
      );
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === updatedMsg.conversationId && c.messages?.[0]?.id === updatedMsg.id) {
            return {
              ...c,
              messages: [updatedMsg],
            };
          }
          return c;
        })
      );
    };

    const handleMessageDeleted = (data: { messageId: string; mode: string; message?: any }) => {
      if (data.mode === 'for_everyone' && data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === data.messageId ? { ...m, ...data.message, isDeleted: true } : m))
        );
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== data.messageId));
      }
    };

    socket.on('new_message', handleNewMessage);
    socket.on('messages_seen', handleMessagesSeen);
    socket.on('chat_notification', handleChatNotification);
    socket.on('new_conversation', handleNewConversation);
    socket.on('members_updated', handleMembersUpdated);
    socket.on('member_left', handleMembersUpdated);
    socket.on('user_typing', handleUserTyping);
    socket.on('message_reaction_updated', handleReactionUpdated);
    socket.on('message_edited', handleMessageEdited);
    socket.on('message_deleted', handleMessageDeleted);

    const handleMessagePinned = (data: {
      conversationId: string;
      messageId: string;
      isPinned: boolean;
      pinnedAt?: string;
      pinnedById?: string;
      message?: any;
    }) => {
      const currentActiveId = activeConversationRef.current?.id || activeConversation?.id;
      if (currentActiveId === data.conversationId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === data.messageId
              ? {
                  ...m,
                  ...(data.message || {}),
                  isPinned: Boolean(data.isPinned),
                  pinnedAt: data.pinnedAt || (data.isPinned ? new Date().toISOString() : null),
                  pinnedById: data.pinnedById || null,
                }
              : m
          )
        );
      }
    };
    socket.on('message_pinned', handleMessagePinned);

    return () => {
      clearTimeout(typingTimeout);
      socket.off('new_message', handleNewMessage);
      socket.off('messages_seen', handleMessagesSeen);
      socket.off('chat_notification', handleChatNotification);
      socket.off('new_conversation', handleNewConversation);
      socket.off('members_updated', handleMembersUpdated);
      socket.off('member_left', handleMembersUpdated);
      socket.off('user_typing', handleUserTyping);
      socket.off('message_reaction_updated', handleReactionUpdated);
      socket.off('message_edited', handleMessageEdited);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('message_pinned', handleMessagePinned);
    };
  }, [socket, activeConversation?.id]);

  // Listen for background replies submitted via desktop/mobile notification actions
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'HROS_CHAT_REPLY_SENT') {
        const { conversationId, message } = event.data;
        if (message && conversationId === activeConversation?.id) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === message.id)) return prev;
            return [...prev, message];
          });
        }
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === conversationId) {
              return {
                ...c,
                messages: message ? [message] : c.messages,
                updatedAt: new Date(),
              };
            }
            return c;
          })
        );
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [activeConversation?.id]);

  // Auto scroll to bottom (immediate on initial load / image settle, smooth on updates)
  useEffect(() => {
    const scroll = () => messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    const raf = requestAnimationFrame(scroll);
    const t = setTimeout(scroll, 180);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [messages, activeConversation?.id]);

  // Clean up object preview URL on unmount or file change
  useEffect(() => {
    return () => {
      if (stagedPreview) {
        URL.revokeObjectURL(stagedPreview);
      }
    };
  }, [stagedPreview]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setStagedFile(file);
    if (file.type.startsWith('image/')) {
      const previewUrl = URL.createObjectURL(file);
      setStagedPreview(previewUrl);
    } else {
      setStagedPreview(null);
    }
  };

  const clearStagedFile = () => {
    if (stagedPreview) {
      URL.revokeObjectURL(stagedPreview);
    }
    setStagedFile(null);
    setStagedPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].kind === 'file') {
        const file = items[i].getAsFile();
        if (file) {
          setStagedFile(file);
          if (file.type.startsWith('image/')) {
            setStagedPreview(URL.createObjectURL(file));
          } else {
            setStagedPreview(null);
          }
          e.preventDefault();
          break;
        }
      }
    }
  };

  const loadOlderMessages = async () => {
    if (!activeConversation?.id || !hasMoreMessages || loadingOlderMessages) return;
    const convId = activeConversation.id;
    const nextPage = msgPage + 1;
    const container = feedScrollRef.current;
    const prevScrollHeight = container?.scrollHeight || 0;
    try {
      setLoadingOlderMessages(true);
      const res = await api.conversations.getMessages(convId, nextPage, 30);
      if (activeConversationRef.current?.id !== convId) return;
      const older = (res.messages || []).filter(
        (m: any) => !m.conversationId || m.conversationId === convId
      );
      setMsgPage(nextPage);
      setHasMoreMessages((res.pagination?.page || nextPage) < (res.pagination?.pages || 1));
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = older.filter((m: any) => !existingIds.has(m.id));
        const merged = [...uniqueOlder, ...prev];
        messagesCacheRef.current[convId] = merged;
        return merged;
      });
      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        }
      });
    } catch {
      // ignore scroll load failure
    } finally {
      setLoadingOlderMessages(false);
    }
  };

  const dispatchOptimisticSend = async (
    convId: string,
    text: string,
    fileToSend: File | null,
    replyObj: any | null,
    existingTempId?: string
  ) => {
    const tempId = existingTempId || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticMsg = {
      id: tempId,
      conversationId: convId,
      senderId: user?.id,
      sender: {
        id: user?.id,
        fullName: user?.fullName || 'You',
        avatarUrl: user?.avatarUrl || null,
        role: user?.role,
      },
      content: text || (fileToSend ? `Sending ${fileToSend.name}...` : ''),
      attachmentUrl: null,
      replyTo: replyObj || null,
      reactions: [],
      isSeen: false,
      createdAt: new Date().toISOString(),
      _optimisticStatus: 'sending' as const,
      _retryPayload: { convId, text, fileToSend, replyObj },
    };

    setMessages((prev) => {
      if (existingTempId) {
        return prev.map((m) => (m.id === existingTempId ? optimisticMsg : m));
      }
      return [...prev, optimisticMsg];
    });

    try {
      let attachmentPayload: string | undefined = undefined;
      if (fileToSend) {
        setUploadingAttachment(true);
        setUploadProgress(0);
        const prepared = await compressImageIfNeeded(fileToSend);
        const uploadRes = await api.uploads.uploadWithProgress(
          prepared,
          'CHAT',
          convId,
          setUploadProgress
        );
        const attachment = uploadRes.attachment;
        attachmentPayload = JSON.stringify({
          url: attachment.fileUrl,
          name: attachment.fileName || prepared.name,
          size: attachment.fileSize || prepared.size,
          mime: attachment.mimeType || prepared.type,
        });
      }

      const res = await api.conversations.sendMessage(convId, {
        content: text,
        attachmentUrl: attachmentPayload,
        replyToId: replyObj?.id,
      });

      const sentMsg = res?.message;
      if (sentMsg) {
        setMessages((prev) => {
          const alreadyHasReal = prev.some((m) => m.id === sentMsg.id);
          if (alreadyHasReal) {
            return prev.filter((m) => m.id !== tempId);
          }
          return prev.map((m) => (m.id === tempId ? sentMsg : m));
        });
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, messages: [sentMsg], updatedAt: new Date(), unreadCount: 0 }
              : c
          )
        );
      }
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId ? { ...m, _optimisticStatus: 'failed' as const } : m
        )
      );
      toastError(err?.message || 'Failed to send message');
    } finally {
      setUploadingAttachment(false);
      setUploadProgress(0);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !stagedFile) || !activeConversation?.id) return;

    // Handle message edit mode
    if (editingMessage) {
      try {
        setSending(true);
        const text = newMessage.trim();
        if (!text) {
          toastError('Message content cannot be empty');
          return;
        }
        await api.conversations.editMessage(activeConversation.id, editingMessage.id, text);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === editingMessage.id
              ? { ...m, content: text, isEdited: true, editedAt: new Date() }
              : m
          )
        );
        setEditingMessage(null);
        setNewMessage('');
        success('Message updated');
      } catch (err: any) {
        toastError(err.message || 'Failed to update message');
      } finally {
        setSending(false);
      }
      return;
    }

    const convId = activeConversation.id;
    const text = newMessage.trim();
    const replyObj = replyingTo;
    const fileToSend = stagedFile;

    setNewMessage('');
    setReplyingTo(null);
    clearStagedFile();

    await dispatchOptimisticSend(convId, text, fileToSend, replyObj);
  };

  const handleCreateGroupChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim()) {
      setGroupTitleError('Please enter a group channel name.');
      toastError('Please enter a group channel name.');
      return;
    }
    setGroupTitleError('');
    if (selectedGroupMemberIds.length < 2) {
      toastError('A group chat must contain more than 2 users (select at least 2 colleagues).');
      return;
    }

    try {
      setCreatingGroup(true);
      const res = await api.conversations.createGroup({
        title: groupTitle.trim(),
        memberIds: selectedGroupMemberIds,
      });

      success(`Group chat "${groupTitle}" created!`);
      setIsGroupModalOpen(false);
      setGroupTitle('');
      setSelectedGroupMemberIds([]);
      setConversations((prev) => [res.conversation, ...prev]);
      selectConversation(res.conversation);
      setActiveTab('GROUP');
    } catch (err: any) {
      toastError(err.message || 'Failed to create group chat');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleAddMembersToGroup = async () => {
    if (!activeConversation || addMemberIds.length === 0) return;

    try {
      setAddingMembers(true);
      const res = await api.conversations.addMembers(activeConversation.id, addMemberIds);
      success('Colleagues added to group chat!');
      setIsAddMemberMode(false);
      setAddMemberIds([]);
      selectConversation(res.conversation);
      fetchData();
    } catch (err: any) {
      toastError(err.message || 'Failed to add members');
    } finally {
      setAddingMembers(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (!activeConversation) return;

    try {
      setLeavingGroup(true);
      await api.conversations.leave(activeConversation.id);
      success('You have left the group chat');
      setIsMembersModalOpen(false);
      selectConversation(null);
      fetchData();
    } catch (err: any) {
      toastError(err.message || 'Failed to leave group');
    } finally {
      setLeavingGroup(false);
    }
  };

  const getConversationTitle = (conv: any) => {
    if (!conv) return 'Conversation';
    if (conv.type === 'PROJECT') {
      return conv.project?.name || conv.title || 'Project Channel';
    }
    if (conv.type === 'GROUP') {
      return conv.title || 'Team Group';
    }
    const otherMember = conv.memberships?.find((m: any) => m.userId !== user?.id)?.user;
    return otherMember?.fullName || 'Direct Message';
  };

  const getOtherDirectMember = (conv: any) => {
    if (!conv || conv.type !== 'DIRECT') return null;
    return conv.memberships?.find((m: any) => m.userId !== user?.id)?.user;
  };

  const toggleGroupMemberSelection = (id: string) => {
    setSelectedGroupMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAddMemberSelection = (id: string) => {
    setAddMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Map ALL team members to direct conversation cards
  const directUsersList = teamMembers.map((member) => {
    const existingConv = conversations.find(
      (c) => c && c.type === 'DIRECT' && c.memberships?.some((m: any) => m.userId === member.id)
    );
    const rawLastMsg = existingConv?.messages?.[0];
    const lastMsg =
      rawLastMsg && (!rawLastMsg.conversationId || rawLastMsg.conversationId === existingConv.id)
        ? rawLastMsg
        : undefined;
    const isSelected =
      activeConversation &&
      activeConversation.type === 'DIRECT' &&
      activeConversation.memberships?.some((m: any) => m.userId === member.id);

    return {
      member,
      existingConv,
      lastMsg,
      isSelected,
      updatedAt: existingConv?.updatedAt || existingConv?.createdAt || 0,
    };
  });

  // Sort direct users: active conversations first, then others alphabetically
  const sortedDirectUsers = [...directUsersList].sort((a, b) => {
    if (a.existingConv && !b.existingConv) return -1;
    if (!a.existingConv && b.existingConv) return 1;
    if (a.existingConv && b.existingConv) {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }
    return a.member.fullName.localeCompare(b.member.fullName);
  });

  // Total unread count across all conversations
  const totalUnreadCount = useMemo(() => {
    return conversations.reduce((acc, c) => acc + (c?.unreadCount || 0), 0);
  }, [conversations]);

  // Search and tab filter for direct users
  const filteredDirectUsers = sortedDirectUsers.filter(({ member, lastMsg, existingConv }) => {
    if (activeTab === 'GROUP') return false;
    if (activeTab === 'UNREAD' && (!existingConv || (existingConv.unreadCount || 0) <= 0)) return false;
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      member.fullName.toLowerCase().includes(q) ||
      member.email.toLowerCase().includes(q) ||
      (member.department && member.department.toLowerCase().includes(q)) ||
      (member.jobTitle && member.jobTitle.toLowerCase().includes(q)) ||
      (lastMsg?.content && lastMsg.content.toLowerCase().includes(q))
    );
  });

  // Group conversations list
  const groupConversations = conversations.filter((c) => c && c.type !== 'DIRECT');
  const filteredGroups = groupConversations.filter((c) => {
    if (activeTab === 'UNREAD' && (!c.unreadCount || c.unreadCount <= 0)) return false;
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    const title = getConversationTitle(c).toLowerCase();
    const lastMsg = c.messages?.[0]?.content?.toLowerCase() || '';
    return title.includes(q) || lastMsg.includes(q);
  });

  // Filter messages for active in-conversation search
  const displayedMessages = useMemo(() => {
    if (!inChatSearchQuery.trim()) return messages;
    const q = inChatSearchQuery.toLowerCase();
    return messages.filter((m) => m.content?.toLowerCase().includes(q));
  }, [messages, inChatSearchQuery]);

  // Filter team members not already in the active group for the "Add Members" modal
  const existingMemberIds = new Set(activeConversation?.memberships?.map((m: any) => m.userId) || []);
  const availableToAdd = teamMembers.filter((m) => {
    if (existingMemberIds.has(m.id)) return false;
    if (isDeptSupervisor && m.role !== 'ADMIN' && (m.department || '').trim().toLowerCase() !== userDeptLower) return false;
    return true;
  });

  return (
    <div className="flex-1 flex flex-col space-y-2 sm:space-y-3 min-h-0 h-full overflow-hidden">
      {/* WhatsApp Chat Scoped High-Contrast Styles (App Brand Theme) */}
      <style>{`
        .chat-reply-quote-me {
          background-color: rgba(0, 0, 0, 0.06) !important;
          border-left: 4px solid #0284C7 !important;
        }
        html.dark .chat-reply-quote-me {
          background-color: rgba(0, 0, 0, 0.35) !important;
          border-left: 4px solid #38BDF8 !important;
        }
        .chat-reply-quote-them {
          background-color: rgba(0, 0, 0, 0.05) !important;
          border-left: 4px solid #0284C7 !important;
        }
        html.dark .chat-reply-quote-them {
          background-color: rgba(255, 255, 255, 0.07) !important;
          border-left: 4px solid #38BDF8 !important;
        }
      `}</style>

      {/* Header (On mobile, hide when an active conversation is open to maximize chat screen) */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${activeConversation ? 'hidden md:flex' : 'flex'}`}>
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-brand-500" />
            Chat &amp; Collaboration
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isAdmin || isSuperAdmin
              ? 'Real-time team messaging, group discussions, and file sharing'
              : 'Direct 1-on-1 messaging and team channels'}
          </p>
        </div>

        {/* Group Chat Button - Admins, Supervisors & Authorized Members */}
        {canCreateGroupChat && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setGroupTitle('');
              setGroupSearch('');
              setSelectedGroupMemberIds([]);
              setIsGroupModalOpen(true);
            }}
            icon={<Users className="w-4 h-4" />}
          >
            Create Group Chat
          </Button>
        )}
      </div>

      {/* Main WhatsApp Window Container */}
      <div className="flex-1 flex bg-white dark:bg-slate-950 border border-slate-800 rounded-xl sm:rounded-2xl overflow-hidden shadow-sm min-h-0">
        {/* Conversations Sidebar (Left Panel) */}
        <div
          className={`w-full md:w-[320px] lg:w-[380px] border-r border-slate-800 flex flex-col bg-white dark:bg-slate-950 shrink-0 min-h-0 ${
            activeConversation ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* WhatsApp Sidebar Top Bar */}
          <div className="py-3 sm:py-0 sm:h-16 px-4 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 gap-2">
            {/* User Profile Info */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                {user?.avatarUrl && !avatarErrors[`curr_user`] ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName || 'User'}
                    onError={() => setAvatarErrors((prev) => ({ ...prev, curr_user: true }))}
                    className="w-10 h-10 rounded-full object-cover border border-slate-300 dark:border-slate-700 shadow-xs"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-brand-600 text-white font-bold text-xs flex items-center justify-center border border-brand-400/30 shadow-xs avatar-badge chat-avatar-badge">
                    <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(user?.fullName || 'ME')}</span>
                  </div>
                )}
                <span
                  className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900"
                  title="Online"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {user?.fullName || 'My Account'}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1">
              {canCreateGroupChat && (
                <button
                  type="button"
                  onClick={() => {
                    setGroupTitle('');
                    setGroupSearch('');
                    setSelectedGroupMemberIds([]);
                    setIsGroupModalOpen(true);
                  }}
                  className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-800 transition cursor-pointer"
                  title="New group chat"
                >
                  <Users className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* WhatsApp Search & Filter Bar */}
          <div className="p-2.5 bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800/70 space-y-2">
            {/* Search Input Box */}
            <div className="relative flex items-center bg-slate-100 dark:bg-slate-900 rounded-lg px-3 py-1.5 border border-transparent focus-within:border-brand-500 transition">
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
              <input
                type="text"
                placeholder="Search or start new chat"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full bg-transparent text-xs text-black dark:text-white placeholder-slate-400 focus:outline-none"
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter('')}
                  className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* WhatsApp Filter Pills: All | Unread | Groups */}
            <div className="flex items-center gap-1.5 text-xs font-semibold overflow-x-auto scrollbar-none no-scrollbar pt-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('ALL')}
                className={`px-3 py-1 rounded-full transition text-[11px] font-bold cursor-pointer ${
                  activeTab === 'ALL'
                    ? 'notif-tab-active !bg-[#052659] dark:!bg-[#2563EB] !text-white shadow-xs'
                    : 'bg-[#EAF4FC] dark:bg-slate-900 !text-[#052659] dark:!text-slate-300 hover:bg-[#D7EEFF] dark:hover:bg-slate-800 border border-[#C1E8FF] dark:border-slate-800'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('UNREAD')}
                className={`px-3 py-1 rounded-full transition text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  activeTab === 'UNREAD'
                    ? 'notif-tab-active !bg-[#052659] dark:!bg-[#2563EB] !text-white shadow-xs'
                    : 'bg-[#EAF4FC] dark:bg-slate-900 !text-[#052659] dark:!text-slate-300 hover:bg-[#D7EEFF] dark:hover:bg-slate-800 border border-[#C1E8FF] dark:border-slate-800'
                }`}
              >
                <span>Unread</span>
                {totalUnreadCount > 0 && (
                  <span
                    className="chat-unread-pill-badge px-1.5 py-0.2 rounded-full text-[10px] font-bold border border-white/70"
                  >
                    {totalUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('GROUP')}
                className={`px-3 py-1 rounded-full transition text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  activeTab === 'GROUP'
                    ? 'notif-tab-active !bg-[#052659] dark:!bg-[#2563EB] !text-white shadow-xs'
                    : 'bg-[#EAF4FC] dark:bg-slate-900 !text-[#052659] dark:!text-slate-300 hover:bg-[#D7EEFF] dark:hover:bg-slate-800 border border-[#C1E8FF] dark:border-slate-800'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>Groups</span>
                {groupConversations.length > 0 && (
                  <span className="text-[10px] opacity-80">({groupConversations.length})</span>
                )}
              </button>
            </div>
          </div>

          {/* Conversations List Area */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {(loadingTeam || loadingConversations) && teamMembers.length === 0 && conversations.length === 0 ? (
              <div className="space-y-3 p-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-1/3 animate-pulse" />
                      <div className="h-3 bg-slate-200 dark:bg-slate-850 rounded w-3/4 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : loadError && teamMembers.length === 0 && conversations.length === 0 ? (
              <div className="text-center py-10 px-4 space-y-3">
                <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{loadError}</p>
                <Button size="sm" variant="secondary" onClick={() => fetchData()}>
                  Retry
                </Button>
              </div>
            ) : (
              <>
                {/* DIRECT USERS LIST */}
                {activeTab === 'ALL' && (
                  <div>
                    {filteredDirectUsers.length === 0 ? (
                      <div className="text-center py-10 px-4">
                        <User className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
                        <p className="text-xs text-slate-500 font-medium">No colleagues found</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {searchFilter ? 'Try another search term' : 'No other team members available'}
                        </p>
                      </div>
                    ) : (
                      filteredDirectUsers.map(({ member, lastMsg, isSelected, existingConv }) => (
                        <button
                          key={member.id}
                          onClick={() => openDirectWithUser(member)}
                          className={`w-full text-left px-3 py-2.5 transition flex items-center gap-3 cursor-pointer relative group ${
                            isSelected
                              ? 'bg-slate-100 dark:bg-slate-800/90 border-l-4 border-brand-500'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          {/* WhatsApp Circular Avatar with Status */}
                          <div className="relative shrink-0">
                            {member.avatarUrl && !avatarErrors[member.id] ? (
                              <img
                                src={member.avatarUrl}
                                alt={member.fullName}
                                onError={() => setAvatarErrors((prev) => ({ ...prev, [member.id]: true }))}
                                className="w-12 h-12 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700/80 shadow-xs"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-brand-600 dark:bg-brand-600 flex items-center justify-center font-bold text-xs text-white avatar-badge chat-avatar-badge shrink-0 border border-brand-400/30 shadow-xs">
                                <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(member.fullName)}</span>
                              </div>
                            )}
                            <span
                              className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                                isUserOnline(member.id)
                                  ? 'bg-emerald-500 ring-2 ring-emerald-500/20'
                                  : 'bg-slate-400 dark:bg-slate-500'
                              }`}
                              title={isUserOnline(member.id) ? 'Online now' : 'Offline'}
                            />
                          </div>

                          {/* Member Info & Last Message Snippet */}
                          <div className="flex-1 min-w-0 py-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-[14px] sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                {member.fullName}
                              </p>
                              <span className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 font-normal shrink-0 ml-1">
                                {formatConversationTime(lastMsg?.createdAt || existingConv?.updatedAt)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-1 mt-0.5">
                              <div className="text-[12px] sm:text-[13px] text-slate-500 dark:text-slate-400 truncate flex items-center min-w-0 flex-1">
                                {lastMsg ? (
                                  <>
                                    {lastMsg.senderId === user?.id && (
                                      <CheckCheck
                                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 inline shrink-0 mr-1 ${
                                          lastMsg.isSeen
                                            ? 'chat-seen-tick text-[#0284C7] dark:text-[#38BDF8] stroke-[2.5]'
                                            : 'chat-unseen-tick text-slate-400 dark:text-slate-500 stroke-[1.8]'
                                        }`}
                                      />
                                    )}
                                    <span className="truncate">{getMessageSnippet(lastMsg)}</span>
                                  </>
                                ) : (
                                  <span className="italic truncate text-slate-400 dark:text-slate-500">
                                    {member.jobTitle || member.department || 'Click to message'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                                {existingConv?.unreadCount > 0 && (
                                  <span
                                    className="avatar-badge min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 !text-white font-bold text-[11px] flex items-center justify-center shadow-xs"
                                    style={{ backgroundColor: '#2563EB', color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                                  >
                                    {existingConv.unreadCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {/* GROUP CHATS LIST */}
                {(activeTab === 'GROUP' || activeTab === 'ALL') && (
                  <div>
                    {activeTab === 'ALL' && filteredGroups.length > 0 && (
                      <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200/60 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span>Group Channels</span>
                        <span>{filteredGroups.length}</span>
                      </div>
                    )}

                    {filteredGroups.length === 0 ? (
                      activeTab === 'GROUP' && (
                        <div className="text-center py-10 px-4">
                          <Users className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
                          <p className="text-xs text-slate-500 font-medium">No group channels</p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {isAdmin || isSuperAdmin || isSupervisor
                              ? 'Click "New Group" above to start a team channel'
                              : 'No group channels are available yet'}
                          </p>
                        </div>
                      )
                    ) : (
                      filteredGroups.map((conv) => {
                        const isSelected = activeConversation?.id === conv.id;
                        const title = getConversationTitle(conv);
                        const isProject = conv.type === 'PROJECT';
                        const lastMsg = conv.messages?.[0];

                        return (
                          <button
                            key={conv.id}
                            onClick={() => selectConversation(conv)}
                            className={`w-full text-left px-3 py-2.5 transition flex items-center gap-3 cursor-pointer relative group ${
                              isSelected
                                ? 'bg-slate-100 dark:bg-slate-800/90 border-l-4 border-brand-500'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <div className="relative shrink-0">
                              <div
                                className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border shadow-xs ${
                                  isProject
                                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                }`}
                              >
                                {isProject ? <Hash className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                              </div>
                            </div>

                            <div className="flex-1 min-w-0 py-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-[14px] sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {title}
                                </p>
                                <span className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 font-normal shrink-0 ml-1">
                                  {formatConversationTime(lastMsg?.createdAt || conv.updatedAt)}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-1 mt-0.5">
                                <div className="text-[12px] sm:text-[13px] text-slate-500 dark:text-slate-400 truncate flex items-center min-w-0 flex-1">
                                  {lastMsg ? (
                                    <>
                                      {lastMsg.senderId === user?.id && (
                                        <CheckCheck
                                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 inline shrink-0 mr-1 ${
                                            lastMsg.isSeen
                                              ? 'chat-seen-tick text-[#0284C7] dark:text-[#38BDF8] stroke-[2.5]'
                                              : 'chat-unseen-tick text-slate-400 dark:text-slate-500 stroke-[1.8]'
                                          }`}
                                        />
                                      )}
                                      {lastMsg.senderId !== user?.id && lastMsg.sender?.fullName && (
                                        <span className="font-semibold text-slate-700 dark:text-slate-300 mr-1">
                                          {lastMsg.sender.fullName}:
                                        </span>
                                      )}
                                      <span className="truncate">{getMessageSnippet(lastMsg)}</span>
                                    </>
                                  ) : (
                                    <span className="truncate text-slate-400 dark:text-slate-500">
                                      {`${conv.memberships?.length || 0} participants`}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                                  {conv.unreadCount > 0 && (
                                    <span
                                    className="avatar-badge min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 !text-white font-bold text-[11px] flex items-center justify-center shadow-xs"
                                    style={{ backgroundColor: '#2563EB', color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                                  >
                                      {conv.unreadCount}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[9px] px-1.5 py-0.2 rounded font-semibold uppercase ${
                                      isProject
                                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400'
                                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                                    }`}
                                  >
                                    {isProject ? 'Project' : 'Group'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                {/* UNREAD TAB ONLY */}
                {activeTab === 'UNREAD' && (
                  <div>
                    {filteredDirectUsers.length === 0 && filteredGroups.length === 0 ? (
                      <div className="text-center py-16 px-4">
                        <div className="w-12 h-12 rounded-full bg-brand-500/10 dark:bg-brand-500/20 flex items-center justify-center mx-auto mb-3 text-brand-500">
                          <CheckCheck className="w-6 h-6 stroke-[2.5]" />
                        </div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">No unread chats</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs mx-auto">
                          You have caught up with all your team messages and group discussions.
                        </p>
                      </div>
                    ) : (
                      <>
                        {filteredDirectUsers.map(({ member, lastMsg, isSelected, existingConv }) => (
                          <button
                            key={member.id}
                            onClick={() => openDirectWithUser(member)}
                            className={`w-full text-left px-3 py-2.5 transition flex items-center gap-3 cursor-pointer relative group ${
                              isSelected
                                ? 'bg-slate-100 dark:bg-slate-800/90 border-l-4 border-brand-500'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <div className="relative shrink-0">
                              {member.avatarUrl && !avatarErrors[member.id] ? (
                                <img
                                  src={member.avatarUrl}
                                  alt={member.fullName}
                                  onError={() => setAvatarErrors((prev) => ({ ...prev, [member.id]: true }))}
                                  className="w-12 h-12 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700/80 shadow-xs"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-full bg-brand-600 dark:bg-brand-600 flex items-center justify-center font-bold text-xs text-white avatar-badge chat-avatar-badge shrink-0 border border-brand-400/30 shadow-xs">
                                  <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(member.fullName)}</span>
                                </div>
                              )}
                              <span
                                className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                                  isUserOnline(member.id)
                                    ? 'bg-emerald-500'
                                    : 'bg-slate-400 dark:bg-slate-500'
                                }`}
                              />
                            </div>

                            <div className="flex-1 min-w-0 py-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-[14px] sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {member.fullName}
                                </p>
                                <span className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 font-normal shrink-0 ml-1">
                                  {formatConversationTime(lastMsg?.createdAt || existingConv?.updatedAt)}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-1 mt-0.5">
                                <div className="text-[12px] sm:text-[13px] text-slate-500 dark:text-slate-400 truncate flex items-center min-w-0 flex-1">
                                  <span className="truncate">{getMessageSnippet(lastMsg)}</span>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                                  {existingConv?.unreadCount > 0 && (
                                    <span
                                    className="avatar-badge min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 !text-white font-bold text-[11px] flex items-center justify-center shadow-xs"
                                    style={{ backgroundColor: '#2563EB', color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                                  >
                                      {existingConv.unreadCount}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}

                        {filteredGroups.map((conv) => {
                          const isSelected = activeConversation?.id === conv.id;
                          const title = getConversationTitle(conv);
                          const isProject = conv.type === 'PROJECT';
                          const lastMsg = conv.messages?.[0];

                          return (
                            <button
                              key={conv.id}
                              onClick={() => selectConversation(conv)}
                              className={`w-full text-left px-3 py-2.5 transition flex items-center gap-3 cursor-pointer relative group ${
                                isSelected
                                  ? 'bg-slate-100 dark:bg-slate-800/90 border-l-4 border-brand-500'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <div className="relative shrink-0">
                                <div
                                  className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border shadow-xs ${
                                    isProject
                                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  }`}
                                >
                                  {isProject ? <Hash className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                                </div>
                              </div>

                              <div className="flex-1 min-w-0 py-0.5">
                                <div className="flex items-center justify-between gap-1">
                                  <p className="text-[14px] sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                    {title}
                                  </p>
                                  <span className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 font-normal shrink-0 ml-1">
                                    {formatConversationTime(lastMsg?.createdAt || conv.updatedAt)}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-1 mt-0.5">
                                  <div className="text-[12px] sm:text-[13px] text-slate-500 dark:text-slate-400 truncate flex items-center min-w-0 flex-1">
                                    {lastMsg?.senderId !== user?.id && lastMsg?.sender?.fullName && (
                                      <span className="font-semibold text-slate-700 dark:text-slate-300 mr-1">
                                        {lastMsg.sender.fullName}:
                                      </span>
                                    )}
                                    <span className="truncate">{getMessageSnippet(lastMsg)}</span>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                                    {conv.unreadCount > 0 && (
                                      <span
                                    className="avatar-badge min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 !text-white font-bold text-[11px] flex items-center justify-center shadow-xs"
                                    style={{ backgroundColor: '#2563EB', color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                                  >
                                        {conv.unreadCount}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Message Area (Full width on mobile when chat active, hidden on mobile when viewing list) */}
        <div className={`flex-1 flex flex-col bg-slate-50 dark:bg-slate-900/90 min-w-0 overflow-hidden ${!activeConversation ? 'hidden md:flex' : 'flex'}`}>
          {activeConversation ? (
            <>
              {/* Active Chat Header */}
              <div className="h-14 sm:h-16 px-2.5 sm:px-4 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 select-none">
                <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                  {/* Mobile Back Button to Return to Chat List */}
                  <button
                    type="button"
                    onClick={() => selectConversation(null)}
                    className="md:hidden p-1.5 sm:p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 transition shrink-0 flex items-center"
                    title="Back to conversations"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  <div
                    onClick={() => setIsInfoDrawerOpen((prev) => !prev)}
                    className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 cursor-pointer group rounded-xl py-1 pr-1.5 transition"
                    title="Click to view contact info, shared photos, documents & links"
                  >
                    {/* WhatsApp Circular Avatar in Header */}
                    <div className="shrink-0 relative">
                      {activeConversation.type === 'DIRECT' ? (
                        (() => {
                          const otherMember = getOtherDirectMember(activeConversation);
                          return otherMember?.avatarUrl && !avatarErrors[otherMember.id] ? (
                            <img
                              src={otherMember.avatarUrl}
                              alt={otherMember.fullName}
                              onError={() => setAvatarErrors((prev) => ({ ...prev, [otherMember.id]: true }))}
                              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shadow-xs shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-brand-600 dark:bg-brand-600 flex items-center justify-center font-bold text-[11px] sm:text-xs text-white avatar-badge chat-avatar-badge shadow-xs border border-brand-400/30 shrink-0">
                              <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(getConversationTitle(activeConversation))}</span>
                            </div>
                          );
                        })()
                      ) : activeConversation.type === 'PROJECT' ? (
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center shrink-0">
                          <Hash className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                          <Users className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-[15px] sm:text-base text-slate-900 dark:text-slate-100 truncate">
                          {getConversationTitle(activeConversation)}
                        </h3>
                        {activeConversation.type !== 'DIRECT' && (
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                              activeConversation.type === 'PROJECT'
                                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {activeConversation.type === 'PROJECT' ? 'Project' : 'Group'}
                          </span>
                        )}
                      </div>

                      {activeConversation.type === 'DIRECT' ? (
                        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                          {typingUser ? (
                            <span className="text-brand-500 dark:text-brand-400 font-medium animate-pulse">typing...</span>
                          ) : isUserOnline(getOtherDirectMember(activeConversation)?.id) ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Online
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400 font-normal">
                              Offline
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                          {activeConversation.memberships?.length || 0} participants
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Header Controls */}
                <div className="flex items-center gap-1 sm:gap-2">
                  {/* WhatsApp Search in Chat Button */}
                  <button
                    type="button"
                    onClick={() => setInChatSearchOpen((prev) => !prev)}
                    className={`p-2 rounded-full transition cursor-pointer text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white ${
                      inChatSearchOpen ? 'bg-slate-200 dark:bg-slate-800 text-brand-600 dark:text-brand-400' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                    title="Search messages in this chat"
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  {/* WhatsApp Media & Info Button */}
                  <button
                    type="button"
                    onClick={() => setIsInfoDrawerOpen((prev) => !prev)}
                    className={`p-2 rounded-full transition cursor-pointer text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white ${
                      isInfoDrawerOpen
                        ? 'bg-slate-200 dark:bg-slate-800 text-brand-600 dark:text-brand-400'
                        : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                    title={isInfoDrawerOpen ? 'Close info panel' : 'View shared photos, docs & links'}
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>

                  {/* View Members Button (for Groups & Projects) */}
                  {activeConversation.type !== 'DIRECT' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddMemberMode(false);
                        setAddMemberIds([]);
                        setIsMembersModalOpen(true);
                      }}
                      className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition cursor-pointer"
                      title="Group Members"
                    >
                      <Users className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* In-Chat Search Bar Bar (Slides down under header) */}
              {inChatSearchOpen && (
                <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 animate-in slide-in-from-top-1 duration-150">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={inChatSearchQuery}
                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                    placeholder="Search in this chat..."
                    className="flex-1 bg-transparent text-xs text-black dark:text-white placeholder-slate-400 focus:outline-none"
                    autoFocus
                  />
                  {inChatSearchQuery && (
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {displayedMessages.length} found
                    </span>
                  )}
                  {inChatSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setInChatSearchQuery('')}
                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearchOpen(false);
                      setInChatSearchQuery('');
                    }}
                    className="text-xs text-brand-600 dark:text-brand-400 font-medium px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}

              {/* Main Chat Body (Feed + WhatsApp Info Drawer) */}
              <div className="flex-1 flex overflow-hidden relative">
                {/* Chat Message Column */}
                <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">

              {/* Pinned Messages Top Banner */}
              {(() => {
                const pinnedList = messages.filter((msg) => msg.isPinned && !msg.isDeleted);
                if (pinnedList.length === 0) return null;
                const safeIndex = activePinnedIndex % pinnedList.length;
                const currentPinned = pinnedList[safeIndex];

                return (
                  <div className="chat-pinned-banner px-3 sm:px-4 py-2 border-b flex items-center justify-between gap-3 text-xs bg-amber-500/10 dark:bg-amber-950/35 border-amber-300/40 dark:border-amber-500/25 backdrop-blur-xs transition">
                    <div
                      onClick={() => {
                        const nextIdx = pinnedList.length > 1 ? (safeIndex + 1) % pinnedList.length : safeIndex;
                        setActivePinnedIndex(nextIdx);
                        scrollToMessage(pinnedList[pinnedList.length > 1 ? nextIdx : safeIndex].id);
                      }}
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 group"
                      title={pinnedList.length > 1 ? 'Click to jump to next pinned message' : 'Click to jump to pinned message'}
                    >
                      <div className="p-1 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 group-hover:scale-110 transition">
                        <Pin className="w-3.5 h-3.5 fill-amber-500/40" />
                      </div>
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-bold text-amber-700 dark:text-amber-400 text-[11px] shrink-0">
                          Pinned {pinnedList.length > 1 ? `(${safeIndex + 1}/${pinnedList.length})` : ''}:
                        </span>
                        <span className="text-slate-800 dark:text-slate-200 text-[11px] truncate">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {currentPinned.sender?.fullName || 'User'}:{' '}
                          </span>
                          {getMessageSnippet(currentPinned)}
                        </span>
                      </div>
                    </div>
                    {(() => {
                      const canUnpin = currentPinned.pinnedById ? currentPinned.pinnedById === user?.id : (isAdmin || isSuperAdmin);
                      return (
                        <div className="flex items-center gap-1 shrink-0">
                          {canUnpin ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePin(currentPinned.id)}
                              disabled={togglingPinId === currentPinned.id}
                              className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-100 dark:hover:bg-slate-800 transition cursor-pointer"
                              title="Unpin message"
                            >
                              <PinOff className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span
                              className="p-1 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60"
                              title="Only the person who pinned this message can unpin it"
                            >
                              <Pin className="w-3.5 h-3.5 fill-amber-400/20 text-amber-500/50" />
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* Message Feed */}
              <div
                ref={feedScrollRef}
                onScroll={(e) => {
                  if (e.currentTarget.scrollTop <= 60 && hasMoreMessages && !loadingOlderMessages) {
                    loadOlderMessages();
                  }
                }}
                className="whatsapp-neutral-wallpaper flex-1 overflow-y-auto overflow-x-hidden px-2 py-2.5 sm:p-5 space-y-2 sm:space-y-3"
              >
                {loadingOlderMessages && (
                  <div className="flex justify-center py-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 shadow-xs">
                      <Loader2 className="w-3 h-3 animate-spin" /> Loading older messages...
                    </span>
                  </div>
                )}
                {loadingMessages ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-slate-200/50 dark:bg-slate-800/40 rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : displayedMessages.length === 0 ? (
                  <div className="text-center py-16">
                    <MessageSquare className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-xs text-slate-500 font-medium">
                      {inChatSearchQuery
                        ? `No messages matching "${inChatSearchQuery}"`
                        : 'No messages in this chat yet.'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {inChatSearchQuery
                        ? 'Try searching with different keywords'
                        : 'Type below and press Send to start the conversation!'}
                    </p>
                  </div>
                ) : (
                  displayedMessages.map((m, index) => {
                    const isMe = m.senderId === user?.id;
                    const isDeletedMsg = Boolean(m.isDeleted) || m.content === 'This message was deleted';
                    const isSystemMsg = !isDeletedMsg && Boolean(m.content?.trim().startsWith('[SYSTEM]'));
                    const attachment = parseAttachment(m.attachmentUrl);
                    const hasText = Boolean(m.content && m.content.trim() && m.content !== 'Sent an attachment' && m.content !== 'This message was deleted');
                    const isImageOnly = attachment?.type === 'image' && !hasText;
                    const groupedReactions = getGroupedReactions(m.reactions);
                    const isHighlighted = highlightedMessageId === m.id;
                    const showDateBadge =
                      index === 0 ||
                      formatChatDateBadge(m.createdAt) !== formatChatDateBadge(displayedMessages[index - 1]?.createdAt);

                    return (
                      <React.Fragment key={m.id}>
                        {/* WhatsApp Centered Date Pill (Natural in-flow, no sticky collision) */}
                        {showDateBadge && (
                          <div className="flex justify-center my-3 select-none">
                            <span className="whatsapp-date-pill px-3 py-1 rounded-lg text-[12px] font-medium shadow-xs">
                              {formatChatDateBadge(m.createdAt)}
                            </span>
                          </div>
                        )}

                        {isSystemMsg ? (
                          <div id={`msg-${m.id}`} className="flex justify-center my-2 select-none px-2">
                            <span className="whatsapp-date-pill px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium text-center shadow-xs">
                              {m.content.trim().replace(/^\[SYSTEM\]\s*/, '')}
                            </span>
                          </div>
                        ) : (

                        <div
                          id={`msg-${m.id}`}
                          onClick={(e) => {
                            if (typeof window !== 'undefined' && window.innerWidth >= 640) return;
                            e.stopPropagation();
                            setActiveMobileActionMsgId((prev) => (prev === m.id ? null : m.id));
                          }}
                          className={`flex gap-2 group relative transition-all duration-200 ${
                            isMe ? 'justify-end' : 'justify-start'
                          } ${
                            isHighlighted
                              ? 'ring-2 ring-brand-400 ring-offset-2 ring-offset-slate-950 bg-brand-500/10 p-1 rounded-2xl'
                              : ''
                          }`}
                        >
                          {/* Sender Avatar ONLY for Group and Project chats (1-on-1 chats use full edge-to-edge space) */}
                          {!isMe && activeConversation.type !== 'DIRECT' && (
                            <div className="shrink-0 mt-0.5">
                              {m.sender?.avatarUrl && !avatarErrors[`msg_${m.id}`] ? (
                                <img
                                  src={m.sender.avatarUrl}
                                  alt={m.sender?.fullName || 'User'}
                                  onError={() => setAvatarErrors((prev) => ({ ...prev, [`msg_${m.id}`]: true }))}
                                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700/80 shadow-xs"
                                />
                              ) : (
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-brand-600 dark:bg-brand-600 flex items-center justify-center text-[10px] font-bold shrink-0 border border-brand-400/30 text-white avatar-badge chat-avatar-badge shadow-xs">
                                  <span className="font-bold text-[10px] tracking-wider text-white avatar-badge chat-avatar-initials" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>
                                    {getInitials(m.sender?.fullName || 'HR')}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          <div className={`max-w-[88%] xs:max-w-[85%] sm:max-w-[75%] md:max-w-md lg:max-w-lg ${isMe ? 'items-end' : 'items-start'} flex flex-col relative`}>
                            {/* Message Bubble + Action Toolbar Row */}
                            <div
                              className={`relative flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5 max-w-full ${
                                isMe ? 'items-end sm:flex-row-reverse' : 'items-start sm:flex-row'
                              }`}
                            >
                              {/* Message Bubble */}
                              <div
                                className={`${isImageOnly ? 'p-1' : 'px-3 py-2 sm:px-3.5 sm:py-2'} text-[15px] sm:text-[14.5px] leading-[22px] sm:leading-relaxed transition-all relative ${
                                  m.isPinned && !isDeletedMsg ? 'ring-2 ring-amber-400/80 shadow-xs ' : ''
                                }${
                                  isDeletedMsg
                                    ? isMe
                                      ? 'whatsapp-bubble-theme-out rounded-2xl italic opacity-75'
                                      : 'whatsapp-bubble-theme-in rounded-2xl italic opacity-75'
                                    : isMe
                                    ? 'whatsapp-bubble-theme-out rounded-2xl shadow-xs'
                                    : 'whatsapp-bubble-theme-in rounded-2xl shadow-xs'
                                }`}
                              >
                                {/* Group Sender Name */}
                                {!isMe && activeConversation.type !== 'DIRECT' && (
                                  <div className={`text-[12px] sm:text-[12.5px] font-semibold text-brand-600 dark:text-brand-400 mb-0.5 select-none ${isImageOnly ? 'px-2 pt-1' : 'pr-2'}`}>
                                    {m.sender?.fullName}
                                  </div>
                                )}

                                {/* WhatsApp Forwarded Indicator */}
                                {m.isForwarded && (
                                  <div className={`flex items-center gap-1.5 mb-1 text-[10px] text-slate-400/90 italic font-medium select-none ${isImageOnly ? 'px-2 pt-1' : ''}`}>
                                    <Forward className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span>Forwarded</span>
                                  </div>
                                )}

                                {/* WhatsApp Pinned Indicator inside Bubble */}
                                {m.isPinned && !isDeletedMsg && (
                                  <div className={`flex items-center gap-1 mb-1 text-[10px] text-amber-500 dark:text-amber-400 font-semibold select-none ${isImageOnly ? 'px-2 pt-1' : ''}`}>
                                    <Pin className="w-3 h-3 fill-amber-400/50 shrink-0" />
                                    <span>Pinned message</span>
                                  </div>
                                )}

                                {/* WhatsApp Quoted Reply Header */}
                                {m.replyTo && (
                                  <div
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      scrollToMessage(m.replyTo.id);
                                    }}
                                    className={`chat-reply-quote mb-1.5 p-2 rounded-lg text-xs border-l-4 cursor-pointer transition select-none ${
                                      isMe
                                        ? 'bg-sky-200/40 dark:bg-sky-950/60 border-sky-500 dark:border-sky-400'
                                        : 'bg-slate-100 dark:bg-slate-800/80 border-brand-500 dark:border-brand-400'
                                    } ${isImageOnly ? 'mx-1 mt-1' : ''}`}
                                    title="Click to view original message"
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-0.5">
                                      <span className="font-bold text-[12px] sm:text-[12.5px] leading-tight text-brand-600 dark:text-sky-300">
                                        {m.replyTo.senderId === user?.id ? 'You' : m.replyTo.sender?.fullName || 'User'}
                                      </span>
                                    </div>
                                    <div className="truncate text-[12px] sm:text-xs leading-snug font-normal text-slate-600 dark:text-slate-300">
                                      {m.replyTo.isDeleted || m.replyTo.content === 'This message was deleted' ? (
                                        <span className="chat-reply-deleted italic opacity-75">This message was deleted</span>
                                      ) : (
                                        getMessageSnippet(m.replyTo)
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Deleted Message Placeholder */}
                                {isDeletedMsg ? (
                                  <div className="flex items-center gap-2 py-0.5 text-xs italic opacity-75 px-1">
                                    <Ban className="w-3.5 h-3.5 shrink-0 opacity-70" />
                                    <span>{isMe ? 'You deleted this message' : `Message deleted by ${m.sender?.fullName || 'user'}`}</span>
                                  </div>
                                ) : (
                                  <>
                                    {/* Rich Attachment Rendering */}
                                    {attachment && (
                                      <div className={hasText ? 'mb-1.5' : ''}>
                                        {/* WhatsApp Image Display: Prominent, perfectly proportioned on mobile and desktop */}
                                        {attachment.type === 'image' && (
                                          <div className="relative overflow-hidden rounded-xl group w-full max-w-[240px] xs:max-w-[280px] sm:max-w-[330px] md:max-w-[360px]">
                                            <img
                                              src={attachment.url}
                                              alt={attachment.name || 'Chat photo'}
                                              className="w-full h-auto min-h-[180px] xs:min-h-[200px] sm:min-h-[220px] max-h-[380px] sm:max-h-[440px] object-cover rounded-xl select-none cursor-pointer transition hover:opacity-95"
                                              onClick={() =>
                                                setActiveImagePreview({
                                                  url: attachment.url,
                                                  name: attachment.name,
                                                })
                                              }
                                              onLoad={() => {
                                                messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
                                              }}
                                              loading="lazy"
                                            />
                                            {/* WhatsApp-Style Semi-Transparent Overlay Timestamp on Image */}
                                            {!hasText && (
                                              <div className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/70 !text-white text-[11px] font-medium flex items-center gap-1 backdrop-blur-xs select-none pointer-events-none shadow-sm">
                                                {m.isEdited && <span className="text-[9px] italic opacity-80 !text-white">edited</span>}
                                                <span className="!text-white">{formatWhatsAppTime(m.createdAt)}</span>
                                                {isMe && !isDeletedMsg && (
                                                  <CheckCheck
                                                    className={`w-3.5 h-3.5 inline ${
                                                      m.isSeen ? 'text-[#38BDF8] stroke-[2.5]' : '!text-white/90 stroke-[1.8]'
                                                    }`}
                                                  />
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        )}

                                        {attachment.type === 'video' && (
                                          <div className="w-full max-w-[240px] xs:max-w-[280px] sm:max-w-[330px] md:max-w-[360px] rounded-xl bg-black">
                                            <div className="rounded-t-xl overflow-visible bg-black">
                                              <ChatVideoPlayer
                                                src={attachment.url}
                                                onDownload={() =>
                                                  downloadDocumentFile(
                                                    attachment.url,
                                                    attachment.name || 'video'
                                                  ).catch((err: any) =>
                                                    toastError(err?.message || 'Failed to download video')
                                                  )
                                                }
                                              />
                                            </div>
                                            <div className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] rounded-b-xl bg-[#F0F8FF] dark:bg-[#071528] border-t border-[#C1E8FF] dark:border-slate-700/80">
                                              <span className="truncate text-[#021024] dark:text-white font-semibold" title={attachment.name}>
                                                {attachment.name}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  downloadDocumentFile(
                                                    attachment.url,
                                                    attachment.name || 'video'
                                                  ).catch((err: any) =>
                                                    toastError(err?.message || 'Failed to download video')
                                                  )
                                                }
                                                className="p-1.5 rounded-lg border border-[#7DA0CA]/60 dark:border-slate-600/80 bg-white dark:bg-[#0B2545] text-[#052659] dark:text-white hover:bg-[#EAF4FC] dark:hover:bg-slate-700 transition shrink-0 cursor-pointer"
                                                title="Download video"
                                              >
                                                <Download className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        )}

                                        {attachment.type === 'audio' && (
                                          <div className="w-60 sm:w-68 max-w-full space-y-1.5">
                                            <audio src={attachment.url} controls className="w-full h-8" />
                                            <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
                                              <span className="truncate max-w-[170px]">{attachment.name}</span>
                                              {attachment.size && <span>{formatFileSize(attachment.size)}</span>}
                                            </div>
                                          </div>
                                        )}

                                        {(attachment.type === 'pdf' || attachment.type === 'file') && (() => {
                                          const isTypeScriptFile = /\.(ts|tsx|mts|cts)$/i.test(attachment.name);
                                          if (isTypeScriptFile) {
                                            return (
                                              <div
                                                className={`w-full min-w-[215px] sm:min-w-[260px] flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2.5 rounded-xl border max-w-full shadow-xs ${
                                                  isMe
                                                    ? 'bg-white/90 dark:bg-[#0B2545]/95 border-sky-200 dark:border-sky-400/30'
                                                    : 'bg-slate-50 dark:bg-slate-800/95 border-slate-200 dark:border-slate-700'
                                                }`}
                                              >
                                                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 text-[11px] font-extrabold">
                                                  TS
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                  <p className="font-semibold text-xs sm:text-sm truncate text-[#021024] dark:text-white" title={attachment.name}>
                                                    {attachment.name}
                                                  </p>
                                                  <p className="text-[11px] font-medium text-[#1E4D7B] dark:text-[#C1E8FF]/90 mt-0.5 truncate">
                                                    TypeScript file{attachment.size ? ` • ${formatFileSize(attachment.size)}` : ''}
                                                  </p>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-end">
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      openDocumentInline(
                                                        attachment.url,
                                                        attachment.name,
                                                        'text/plain'
                                                      ).catch((err: any) =>
                                                        toastError(err?.message || 'Failed to open file')
                                                      );
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300/70 dark:border-slate-600/80 bg-white/80 dark:bg-slate-900/70 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-900 transition cursor-pointer"
                                                    title="Open in new tab"
                                                  >
                                                    <Eye className="w-3.5 h-3.5 shrink-0" />
                                                    <span>View</span>
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      downloadDocumentFile(
                                                        attachment.url,
                                                        attachment.name,
                                                        'text/plain'
                                                      ).catch((err: any) =>
                                                        toastError(err?.message || 'Failed to download file')
                                                      );
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300/70 dark:border-slate-600/80 bg-white/80 dark:bg-slate-900/70 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-900 transition cursor-pointer"
                                                    title="Download attachment"
                                                  >
                                                    <Download className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="hidden sm:inline">Download</span>
                                                  </button>
                                                </div>
                                              </div>
                                            );
                                          }

                                          return (
                                            <div
                                              onClick={() => {
                                                openDocumentInline(
                                                  attachment.url,
                                                  attachment.name,
                                                  attachment.mime
                                                ).catch((err: any) =>
                                                  toastError(err?.message || 'Failed to open document')
                                                );
                                              }}
                                              className={`w-full min-w-[215px] sm:min-w-[260px] flex items-center gap-2.5 sm:gap-3 p-2.5 rounded-xl border cursor-pointer hover:opacity-95 transition shadow-xs ${
                                                isMe
                                                  ? 'bg-white/90 dark:bg-[#0B2545]/95 border-sky-200 dark:border-sky-400/30'
                                                  : 'bg-slate-50 dark:bg-slate-800/95 border-slate-200 dark:border-slate-700'
                                              }`}
                                            >
                                              <div
                                                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                                                  attachment.type === 'pdf'
                                                    ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30'
                                                    : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30'
                                                }`}
                                              >
                                                {attachment.type === 'pdf' ? (
                                                  <FileText className="w-5 h-5" />
                                                ) : (
                                                  <FileIcon className="w-5 h-5" />
                                                )}
                                              </div>
                                              <div className="min-w-0 flex-1">
                                                <p className="font-semibold text-xs sm:text-sm truncate text-[#021024] dark:text-white" title={attachment.name}>
                                                  {attachment.name}
                                                </p>
                                                <p className="text-[11px] font-medium text-[#1E4D7B] dark:text-[#C1E8FF]/90 mt-0.5 truncate">
                                                  {attachment.size ? formatFileSize(attachment.size) : 'File'} • Tap to open
                                                </p>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  downloadDocumentFile(
                                                    attachment.url,
                                                    attachment.name,
                                                    attachment.mime
                                                  ).catch((err: any) =>
                                                    toastError(err?.message || 'Failed to download document')
                                                  );
                                                }}
                                                className="p-2 rounded-lg border border-slate-200/80 dark:border-slate-600/80 bg-slate-100/80 dark:bg-slate-800 text-[#052659] dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0"
                                                title="Download attachment"
                                              >
                                                <Download className="w-4 h-4" />
                                              </button>
                                            </div>
                                          );
                                        })()}
                                      </div>
                                    )}

                                    {/* Text Content + Floated WhatsApp Timestamp & Seen Ticks (Only render when not image-only) */}
                                    {(!attachment || attachment.type !== 'image' || hasText) && (
                                      <div className={`break-words ${attachment && attachment.type === 'image' && hasText ? 'px-1 pt-1.5' : ''}`}>
                                        {hasText && <span className="text-[15px] sm:text-[14.5px] leading-[22px] sm:leading-relaxed whitespace-pre-wrap">{renderMessageWithLinks(m.content)}</span>}
                                        {!attachment && !hasText && <span className="text-[15px] sm:text-[14.5px] leading-[22px] sm:leading-relaxed whitespace-pre-wrap">{renderMessageWithLinks(m.content)}</span>}

                                        <span className="float-right ml-2.5 mt-1 -mb-0.5 inline-flex items-center justify-end gap-1 text-[11px] sm:text-[11.5px] text-slate-500 dark:text-slate-400 select-none">
                                          {m.isEdited && <span className="text-[9px] italic opacity-80">edited</span>}
                                          {m._optimisticStatus === 'sending' ? (
                                            <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                                              <Loader2 className="w-3 h-3 animate-spin" /> Sending
                                            </span>
                                          ) : m._optimisticStatus === 'failed' ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                if (m._retryPayload) {
                                                  dispatchOptimisticSend(
                                                    m._retryPayload.convId,
                                                    m._retryPayload.text,
                                                    m._retryPayload.fileToSend,
                                                    m._retryPayload.replyObj,
                                                    m.id
                                                  );
                                                }
                                              }}
                                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                                            >
                                              Failed - Retry
                                            </button>
                                          ) : (
                                            <>
                                              <span>{formatWhatsAppTime(m.createdAt)}</span>
                                              {isMe && !isDeletedMsg && (
                                                <CheckCheck
                                                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 inline ${
                                                    m.isSeen
                                                      ? 'text-[#0284C7] dark:text-[#38BDF8] stroke-[2.5]'
                                                      : 'text-slate-400 dark:text-slate-500 stroke-[1.8]'
                                                  }`}
                                                />
                                              )}
                                            </>
                                          )}
                                        </span>
                                      </div>
                                    )}
                                  </>
                                )}

                                {/* WhatsApp Floating Reactions Pill Overlapping Bubble Edge */}
                                {!isDeletedMsg && groupedReactions.length > 0 && (
                                  <div
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReactionsModalMessage(m);
                                    }}
                                    className={`absolute -bottom-2.5 z-20 flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-full px-1.5 py-0.5 shadow-xs text-[11px] gap-0.5 cursor-pointer hover:scale-105 transition select-none ${
                                      isMe ? 'right-2' : 'left-2'
                                    }`}
                                    title="View reactions"
                                  >
                                    {groupedReactions.map((gr) => (
                                      <span key={gr.emoji}>{gr.emoji}</span>
                                    ))}
                                    {groupedReactions.reduce((acc, r) => acc + r.count, 0) > 1 && (
                                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold ml-0.5">
                                        {groupedReactions.reduce((acc, r) => acc + r.count, 0)}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Floating Action Toolbar (React, Reply, 3-dots, or Delete for deleted message) */}
                              {isDeletedMsg ? (
                                <div
                                  className="flex items-center gap-1 transition-opacity duration-150 shrink-0 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto"
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeleteModal({ isOpen: true, message: m });
                                      setActiveActionMenu(null);
                                    }}
                                    className="chat-action-trigger p-1 sm:p-1.5 rounded-full bg-slate-900/90 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border border-slate-700/70 shadow-md transition cursor-pointer"
                                    title="Delete message"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div
                                  className={`items-center gap-1 transition-opacity duration-150 shrink-0 ${
                                    activeActionMenu === m.id ||
                                    activeReactionPicker === m.id ||
                                    activeMobileActionMsgId === m.id
                                      ? 'flex opacity-100 pointer-events-auto'
                                      : 'hidden sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:pointer-events-none sm:group-hover:pointer-events-auto'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveActionMenu(null);
                                      setActiveReactionPicker(activeReactionPicker === m.id ? null : m.id);
                                    }}
                                    className="chat-action-trigger p-1 sm:p-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-amber-400 border border-slate-700/70 shadow-md transition cursor-pointer"
                                    title="Add reaction"
                                  >
                                    <Smile className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReplyingTo(m);
                                      setEditingMessage(null);
                                      setActiveActionMenu(null);
                                      setActiveReactionPicker(null);
                                    }}
                                    className="chat-action-trigger p-1 sm:p-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-brand-400 border border-slate-700/70 shadow-md transition cursor-pointer"
                                    title="Reply"
                                  >
                                    <CornerUpLeft className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setForwardModal({ isOpen: true, message: m });
                                      setForwardTargetIds([]);
                                      setForwardSearch('');
                                      setActiveActionMenu(null);
                                      setActiveReactionPicker(null);
                                    }}
                                    className="chat-action-trigger p-1 sm:p-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-sky-400 border border-slate-700/70 shadow-md transition cursor-pointer"
                                    title="Forward message"
                                  >
                                    <Forward className="w-3.5 h-3.5" />
                                  </button>

                                  {(() => {
                                    const canUnpin = m.pinnedById ? m.pinnedById === user?.id : (isAdmin || isSuperAdmin);
                                    return (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (m.isPinned && !canUnpin) {
                                            toastError('Only the person who pinned this message can unpin it');
                                            return;
                                          }
                                          handleTogglePin(m.id);
                                        }}
                                        disabled={togglingPinId === m.id || (m.isPinned && !canUnpin)}
                                        className={`chat-action-trigger p-1 sm:p-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 shadow-md transition ${
                                          m.isPinned && !canUnpin
                                            ? 'text-amber-500/50 opacity-60 cursor-not-allowed'
                                            : m.isPinned
                                            ? 'text-amber-400 cursor-pointer'
                                            : 'text-slate-400 hover:text-amber-400 cursor-pointer'
                                        }`}
                                        title={
                                          m.isPinned
                                            ? canUnpin
                                              ? 'Unpin message'
                                              : 'Pinned (Only the pinner can unpin)'
                                            : 'Pin message'
                                        }
                                      >
                                        {m.isPinned ? (
                                          <Pin className="w-3.5 h-3.5 fill-amber-400/30" />
                                        ) : (
                                          <Pin className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    );
                                  })()}

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveReactionPicker(null);
                                      if (activeActionMenu === m.id) {
                                        setActiveActionMenu(null);
                                      } else {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        const scrollContainer = e.currentTarget.closest('.whatsapp-neutral-wallpaper');
                                        const containerRect = scrollContainer?.getBoundingClientRect();
                                        const containerTop = containerRect ? containerRect.top : 0;
                                        const containerBottom = containerRect
                                          ? containerRect.bottom
                                          : typeof window !== 'undefined'
                                          ? window.innerHeight - 90
                                          : 600;
                                        const spaceAbove = rect.top - containerTop;
                                        const spaceBelow = containerBottom - rect.bottom;
                                        setActionMenuDirection(spaceAbove >= 220 || spaceBelow < 280 ? 'up' : 'down');
                                        setActiveActionMenu(m.id);
                                      }
                                    }}
                                    className="chat-action-trigger p-1 sm:p-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700/70 shadow-md transition cursor-pointer"
                                    title="More actions"
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              {/* Quick Emoji Reaction Bar (When Clicked) */}
                              {activeReactionPicker === m.id && !m.isDeleted && (
                                <div
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onTouchStart={(e) => e.stopPropagation()}
                                  className={`chat-reaction-picker absolute -top-11 sm:-top-12 ${
                                    isMe ? 'right-0' : 'left-0'
                                  } z-40 max-w-[calc(100vw-36px)] flex items-center gap-1 sm:gap-1.5 bg-slate-900 border border-slate-700/90 rounded-full shadow-2xl px-2.5 sm:px-3 py-1 sm:py-1.5 animate-in zoom-in-95 duration-150 backdrop-blur-md overflow-x-auto scrollbar-none no-scrollbar [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {QUICK_REACTIONS.map((emoji) => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleReaction(m.id, emoji);
                                        setActiveReactionPicker(null);
                                      }}
                                      className="text-lg hover:scale-130 active:scale-95 transform transition-transform duration-100 p-0.5 select-none cursor-pointer"
                                      title={`React ${emoji}`}
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveReactionPicker(null);
                                      setFullReactionPickerMessageId(m.id);
                                    }}
                                    className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0 ml-0.5 border border-slate-700/60"
                                    title="Pick any emoji reaction"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              {/* More Options Dropdown Menu */}
                              {activeActionMenu === m.id && !isDeletedMsg && (
                                <div
                                  className={`chat-action-menu absolute ${
                                    actionMenuDirection === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  } ${
                                    isMe ? 'right-0' : 'left-0'
                                  } z-40 w-40 bg-slate-900 border border-slate-700/90 rounded-xl shadow-2xl py-1 text-xs animate-in zoom-in-95 duration-100 divide-y divide-slate-800`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="py-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setReplyingTo(m);
                                        setEditingMessage(null);
                                        setActiveActionMenu(null);
                                      }}
                                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-800 text-left text-slate-200 transition cursor-pointer"
                                    >
                                      <CornerUpLeft className="w-3.5 h-3.5 text-brand-400" /> Reply
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveActionMenu(null);
                                        setActiveReactionPicker(m.id);
                                      }}
                                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-800 text-left text-amber-300 transition cursor-pointer"
                                    >
                                      <Smile className="w-3.5 h-3.5 text-amber-400" /> React
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setForwardModal({ isOpen: true, message: m });
                                        setForwardTargetIds([]);
                                        setForwardSearch('');
                                        setActiveActionMenu(null);
                                      }}
                                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-800 text-left text-sky-300 hover:text-sky-200 transition cursor-pointer"
                                    >
                                      <Forward className="w-3.5 h-3.5 text-sky-400" /> Forward
                                    </button>
                                    {(() => {
                                      const canUnpin = m.pinnedById ? m.pinnedById === user?.id : (isAdmin || isSuperAdmin);
                                      if (m.isPinned && !canUnpin) {
                                        return (
                                          <div
                                            className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-500 opacity-60 cursor-not-allowed select-none text-left"
                                            title="Only the person who pinned this message can unpin it"
                                          >
                                            <Pin className="w-3.5 h-3.5 text-amber-500/50" /> Pinned (Pinner only)
                                          </div>
                                        );
                                      }
                                      return (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleTogglePin(m.id);
                                          }}
                                          disabled={togglingPinId === m.id}
                                          className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-800 text-left text-amber-300 hover:text-amber-200 transition cursor-pointer"
                                        >
                                          {m.isPinned ? (
                                            <>
                                              <PinOff className="w-3.5 h-3.5 text-amber-400" /> Unpin Message
                                            </>
                                          ) : (
                                            <>
                                              <Pin className="w-3.5 h-3.5 text-amber-400" /> Pin Message
                                            </>
                                          )}
                                        </button>
                                      );
                                    })()}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const text = m.content || '';
                                        navigator.clipboard.writeText(text);
                                        success('Message copied');
                                        setActiveActionMenu(null);
                                      }}
                                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-800 text-left text-slate-200 transition cursor-pointer"
                                    >
                                      <Copy className="w-3.5 h-3.5 text-slate-400" /> Copy
                                    </button>
                                    {isMe && !isDeletedMsg && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingMessage(m);
                                          setNewMessage(m.content || '');
                                          setReplyingTo(null);
                                          setActiveActionMenu(null);
                                        }}
                                        className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-800 text-left text-brand-300 transition cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5 text-brand-400" /> Edit
                                      </button>
                                    )}
                                  </div>
                                  <div className="py-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDeleteModal({ isOpen: true, message: m });
                                        setActiveActionMenu(null);
                                      }}
                                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-rose-950/40 text-left text-rose-400 transition cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-rose-400" /> Delete
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Staged File Preview Banner */}
              {stagedFile && (
                <div className="px-4 py-2.5 bg-slate-900/95 border-t border-slate-800/80 flex items-center justify-between gap-3 animate-in fade-in duration-200">
                  <div className="flex items-center gap-3 min-w-0">
                    {stagedPreview ? (
                      <img
                        src={stagedPreview}
                        alt="Preview"
                        className="w-11 h-11 object-cover rounded-lg border border-slate-700/70 shrink-0"
                      />
                    ) : detectAttachmentType(stagedFile.name, stagedFile.type) === 'video' ? (
                      <div className="w-11 h-11 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                        <Film className="w-5 h-5" />
                      </div>
                    ) : detectAttachmentType(stagedFile.name, stagedFile.type) === 'audio' ? (
                      <div className="w-11 h-11 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <Music className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-400 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate max-w-[200px] sm:max-w-xs">
                        {stagedFile.name}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatFileSize(stagedFile.size)} • {stagedFile.type || 'Attachment'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {uploadingAttachment && (
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-brand-500 transition-all duration-150"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-brand-400 font-medium tabular-nums">
                          {uploadProgress}%
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={clearStagedFile}
                      disabled={uploadingAttachment}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                      title="Remove attachment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Typing Indicator Status */}
              {typingUser && (
                <div className="px-4 py-1 text-[11px] text-brand-300 italic flex items-center gap-1.5 animate-pulse bg-slate-950/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-400"></span>
                  <span>{typingUser} is typing...</span>
                </div>
              )}

              {/* WhatsApp Reply Preview Banner */}
              {replyingTo && (
                <div className="chat-reply-input-bar px-3 sm:px-4 py-2 border-t flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150">
                  <div className="chat-reply-input-inner flex items-center gap-2.5 min-w-0 border-l-4 border-sky-400 dark:border-sky-400 pl-2.5 py-0.5">
                    <CornerUpLeft className="chat-reply-input-icon w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="chat-reply-bar-title text-[11px] font-bold">
                        Replying to {replyingTo.senderId === user?.id ? 'yourself' : replyingTo.sender?.fullName || 'User'}
                      </div>
                      <div className="chat-reply-bar-text text-[11px] truncate max-w-sm sm:max-w-md">
                        {replyingTo.isDeleted ? 'This message was deleted' : getMessageSnippet(replyingTo)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="chat-reply-bar-close p-1.5 rounded-lg transition shrink-0"
                    title="Cancel reply"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Message Edit Mode Banner */}
              {editingMessage && (
                <div className="chat-edit-input-bar px-3 sm:px-4 py-2 border-t flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150">
                  <div className="chat-edit-input-inner flex items-center gap-2.5 min-w-0 border-l-4 border-amber-500 pl-2.5 py-0.5">
                    <Pencil className="chat-edit-input-icon w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="chat-edit-bar-title text-[11px] font-bold">Editing message</div>
                      <div className="chat-edit-bar-text text-[11px] truncate max-w-sm sm:max-w-md">{editingMessage.content}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMessage(null);
                      setNewMessage('');
                    }}
                    className="chat-edit-bar-close p-1.5 rounded-lg transition shrink-0"
                    title="Cancel editing"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Mobile Emoji Drawer (Inline Full-Width, Never Cut Off) */}
              {isInputEmojiPickerOpen && (
                <div
                  ref={mobileEmojiDrawerRef}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="mobile-emoji-drawer block sm:hidden border-t border-slate-800 bg-slate-950/95 w-full shrink-0 animate-in slide-in-from-bottom-2 duration-150"
                >
                  <WhatsAppEmojiPicker
                    isOpen={isInputEmojiPickerOpen}
                    onClose={() => setIsInputEmojiPickerOpen(false)}
                    onEmojiSelect={handleInputEmojiSelect}
                    position="inline"
                    width="100%"
                    height={280}
                  />
                </div>
              )}

              {/* WhatsApp Message Input Bar */}
              <form
                onSubmit={handleSendMessage}
                onPaste={handlePaste}
                className="w-full px-3 py-2 sm:px-4 sm:py-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center gap-1.5 sm:gap-2.5 min-w-0 relative select-none shrink-0"
              >
                {/* Desktop WhatsApp Emoji Popover Card (Anchored Above Input, Never Cut Off) */}
                {isInputEmojiPickerOpen && (
                  <div
                    ref={desktopEmojiPopoverRef}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="desktop-emoji-popover hidden sm:block absolute bottom-full mb-3 left-2 sm:left-4 z-50 animate-in fade-in zoom-in-95 duration-100 shadow-2xl"
                  >
                    <WhatsAppEmojiPicker
                      isOpen={isInputEmojiPickerOpen}
                      onClose={() => setIsInputEmojiPickerOpen(false)}
                      onEmojiSelect={handleInputEmojiSelect}
                      position="popover"
                      width={360}
                      height={400}
                    />
                  </div>
                )}

                {/* Hidden File Input */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                  accept="*/*"
                />

                {/* WhatsApp Smile Emoji Picker Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    messageInputRef.current?.blur();
                    setIsInputEmojiPickerOpen((prev) => !prev);
                  }}
                  className={`emoji-picker-trigger p-2 sm:p-2.5 rounded-full transition flex items-center justify-center shrink-0 cursor-pointer ${
                    isInputEmojiPickerOpen
                      ? 'bg-slate-200 dark:bg-slate-800 text-brand-600 dark:text-brand-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                  title={isInputEmojiPickerOpen ? 'Close emojis' : 'Emoji'}
                >
                  <Smile className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                {/* WhatsApp Attachment Clip Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending || !!editingMessage}
                  className={`p-2 sm:p-2.5 rounded-full transition flex items-center justify-center shrink-0 cursor-pointer ${
                    stagedFile
                      ? 'bg-brand-500/20 text-brand-500 dark:text-brand-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40'
                  }`}
                  title="Attach"
                >
                  <Paperclip className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                {/* WhatsApp Text Input Pill */}
                <input
                  ref={messageInputRef}
                  type="text"
                  value={newMessage}
                  onChange={(e) => {
                    setNewMessage(e.target.value);
                    if (socket && isConnected && activeConversation?.id) {
                      socket.emit('typing', { conversationId: activeConversation.id, isTyping: true });
                    }
                  }}
                  placeholder={
                    editingMessage
                      ? 'Edit message...'
                      : replyingTo
                      ? `Replying to ${replyingTo.senderId === user?.id ? 'yourself' : replyingTo.sender?.fullName || 'User'}...`
                      : stagedFile
                      ? 'Add a caption...'
                      : 'Type a message'
                  }
                  className="flex-1 min-w-0 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-lg px-3.5 sm:px-4 py-2 sm:py-2.5 text-base sm:text-sm text-black dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-brand-500 transition shadow-2xs"
                />

                {/* WhatsApp Circular Send Button */}
                <button
                  type="submit"
                  disabled={!newMessage.trim() && !stagedFile}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-brand-600 hover:bg-brand-700 active:scale-95 text-white flex items-center justify-center shadow-xs shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title={editingMessage ? 'Save edit' : 'Send message'}
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                  ) : editingMessage ? (
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <Send className="w-4 h-4 sm:w-5 sm:h-5 ml-0.5" />
                  )}
                </button>
              </form>
            </div>

            {/* WhatsApp Contact / Group Info & Media Drawer */}
            {isInfoDrawerOpen && (
              <aside className="chat-info-drawer w-full sm:w-96 md:w-96 shrink-0 border-l border-slate-800 bg-slate-950/95 dark:bg-slate-950/98 backdrop-blur-md flex flex-col h-full overflow-hidden z-30 absolute inset-0 md:relative animate-in slide-in-from-right duration-200">
                {/* Drawer Header */}
                <div className="chat-info-drawer-header h-16 border-b border-slate-800 px-4 flex items-center justify-between shrink-0 bg-slate-950/80">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsInfoDrawerOpen(false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                      title="Close"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    <h3 className="font-bold text-sm text-white">
                      {activeConversation.type === 'DIRECT' ? 'Contact info' : 'Group info'}
                    </h3>
                  </div>
                </div>

                {/* Drawer Scrollable Content */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
                  {/* Section: Profile Card */}
                  <div className="chat-info-drawer-profile p-5 flex flex-col items-center text-center bg-slate-950/30">
                    <div className="relative mb-3">
                      {activeConversation.type === 'DIRECT' ? (
                        (() => {
                          const otherMember = getOtherDirectMember(activeConversation);
                          return otherMember?.avatarUrl && !avatarErrors[`drawer_${otherMember.id}`] ? (
                            <img
                              src={otherMember.avatarUrl}
                              alt={otherMember.fullName}
                              onError={() => setAvatarErrors((prev) => ({ ...prev, [`drawer_${otherMember.id}`]: true }))}
                              onClick={() => otherMember.avatarUrl && setActiveImagePreview({ url: otherMember.avatarUrl, name: otherMember.fullName })}
                              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-brand-500/50 shadow-xl cursor-pointer hover:scale-105 transition"
                            />
                          ) : (
                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-brand-600 flex items-center justify-center font-black text-2xl text-white shadow-xl border-2 border-brand-400/40 avatar-badge chat-avatar-badge">
                              <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(getConversationTitle(activeConversation))}</span>
                            </div>
                          );
                        })()
                      ) : activeConversation.type === 'PROJECT' ? (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-indigo-950 text-indigo-300 border-2 border-indigo-700/60 flex items-center justify-center shadow-xl">
                          <Hash className="w-10 h-10" />
                        </div>
                      ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-emerald-950 text-emerald-300 border-2 border-emerald-700/60 flex items-center justify-center shadow-xl">
                          <Users className="w-10 h-10" />
                        </div>
                      )}
                    </div>

                    <h4 className="text-base font-bold text-white">
                      {getConversationTitle(activeConversation)}
                    </h4>

                    {activeConversation.type === 'DIRECT' ? (
                      (() => {
                        const other = getOtherDirectMember(activeConversation);
                        return (
                          <div className="mt-1 space-y-1">
                            <p className="text-xs text-slate-400">
                              {isUserOnline(other?.id) ? (
                                <span className="text-emerald-400 font-medium">Online now</span>
                              ) : (
                                <span>Offline</span>
                              )}
                            </p>
                            {other?.jobTitle && (
                              <p className="text-xs text-slate-300 font-medium">{other.jobTitle}</p>
                            )}
                            {other?.role && (
                              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                {other.role}
                              </span>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <div className="mt-1 space-y-1">
                        <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30">
                          {activeConversation.type === 'PROJECT' ? 'Project Channel' : 'Group Discussion'}
                        </span>
                        <p className="text-xs text-slate-400">
                          {activeConversation.memberships?.length || 0} participants
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Section: Direct Contact Details (Email, Role, Department) */}
                  {activeConversation.type === 'DIRECT' && (() => {
                    const other = getOtherDirectMember(activeConversation);
                    if (!other) return null;
                    return (
                      <div className="p-4 space-y-3 bg-slate-900/30 text-xs">
                        {other.email && (
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Mail className="w-4 h-4 text-brand-400 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-[10px] text-slate-400">Email Address</p>
                                <p className="text-slate-200 font-medium truncate">{other.email}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(other.email);
                                success('Email copied to clipboard');
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                              title="Copy email"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {other.department && (
                          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                            <Building className="w-4 h-4 text-emerald-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[10px] text-slate-400">Department</p>
                              <p className="text-slate-200 font-medium truncate">{other.department}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Section: WhatsApp Media, Links and Docs Header & Tabs */}
                  <div className="p-3 bg-slate-950/40">
                    <div className="flex items-center justify-between mb-2.5 px-1">
                      <span className="text-xs font-bold text-slate-200">Media, links and docs</span>
                      <span className="text-[11px] text-slate-400">{allMediaMessages.length} total</span>
                    </div>

                    {/* WhatsApp Tabs */}
                    <div className="chat-info-drawer-tab-bar flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto scrollbar-none no-scrollbar [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      <button
                        type="button"
                        onClick={() => setInfoTab('MEDIA')}
                        className={`flex-none shrink-0 whitespace-nowrap py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                          infoTab === 'MEDIA'
                            ? 'bg-brand-600 text-white shadow-xs'
                            : 'chat-info-drawer-tab-inactive text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <ImageIcon className="w-3 h-3 shrink-0" />
                        <span>Media</span>
                        <span className="text-[10px] px-1 py-0.1 rounded-full bg-black/30 font-bold">{mediaItems.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setInfoTab('DOCS')}
                        className={`flex-none shrink-0 whitespace-nowrap py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                          infoTab === 'DOCS'
                            ? 'bg-brand-600 text-white shadow-xs'
                            : 'chat-info-drawer-tab-inactive text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <FileText className="w-3 h-3 shrink-0" />
                        <span>Docs</span>
                        <span className="text-[10px] px-1 py-0.1 rounded-full bg-black/30 font-bold">{docItems.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setInfoTab('LINKS')}
                        className={`flex-none shrink-0 whitespace-nowrap py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                          infoTab === 'LINKS'
                            ? 'bg-brand-600 text-white shadow-xs'
                            : 'chat-info-drawer-tab-inactive text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <LinkIcon className="w-3 h-3 shrink-0" />
                        <span>Links</span>
                        <span className="text-[10px] px-1 py-0.1 rounded-full bg-black/30 font-bold">{linkItems.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setInfoTab('PINNED')}
                        className={`flex-none shrink-0 whitespace-nowrap py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                          infoTab === 'PINNED'
                            ? 'bg-brand-600 text-white shadow-xs'
                            : 'chat-info-drawer-tab-inactive text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <Pin className="w-3 h-3 shrink-0" />
                        <span>Pinned</span>
                        <span className="text-[10px] px-1 py-0.1 rounded-full bg-black/30 font-bold">{pinnedItems.length}</span>
                      </button>

                      {activeConversation.type !== 'DIRECT' && (
                        <button
                          type="button"
                          onClick={() => setInfoTab('MEMBERS')}
                          className={`flex-none shrink-0 whitespace-nowrap py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                            infoTab === 'MEMBERS'
                              ? 'bg-brand-600 text-white shadow-xs'
                              : 'chat-info-drawer-tab-inactive text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          <Users className="w-3 h-3 shrink-0" />
                          <span>Members</span>
                          <span className="text-[10px] px-1 py-0.1 rounded-full bg-black/30 font-bold">{activeConversation.memberships?.length || 0}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tab Panels */}
                  <div className="p-3">
                    {loadingHistoryMedia && mediaItems.length === 0 && docItems.length === 0 && linkItems.length === 0 ? (
                      <div className="p-8 flex flex-col items-center justify-center text-slate-400 space-y-2">
                        <Loader2 className="w-6 h-6 animate-spin text-brand-400" />
                        <p className="text-xs">Loading media & documents...</p>
                      </div>
                    ) : null}

                    {/* TAB 1: MEDIA */}
                    {infoTab === 'MEDIA' && (
                      mediaItems.length === 0 ? (
                        <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
                          <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-2.5 text-slate-500">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-semibold text-slate-300">No media yet</p>
                          <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">
                            Photos and videos shared in this chat will appear here.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5">
                          {mediaItems.map((item: any, idx: number) => (
                            <div
                              key={`${item.messageId}-${idx}`}
                              onClick={() => {
                                if (item.attachment.type === 'image') {
                                  setActiveImagePreview({ url: item.attachment.url, name: item.attachment.name });
                                } else {
                                  openDocumentInline(
                                    item.attachment.url,
                                    item.attachment.name,
                                    item.attachment.mime
                                  ).catch((err: any) =>
                                    toastError(err?.message || 'Failed to open document')
                                  );
                                }
                              }}
                              className="group relative aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-800 cursor-pointer shadow-xs"
                              title={item.attachment.name}
                            >
                              {item.attachment.type === 'image' ? (
                                <img
                                  src={item.attachment.url}
                                  alt={item.attachment.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center text-slate-400">
                                  <div className="w-8 h-8 rounded-full bg-brand-600/80 flex items-center justify-center text-white shadow-md">
                                    <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                                  </div>
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                                <ExternalLink className="w-4 h-4 text-white" />
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    )}

                    {/* TAB 2: DOCS */}
                    {infoTab === 'DOCS' && (
                      docItems.length === 0 ? (
                        <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
                          <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-2.5 text-slate-500">
                            <FileText className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-semibold text-slate-300">No documents yet</p>
                          <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">
                            PDFs, spreadsheets, and files shared in this chat will appear here.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {docItems.map((item: any, idx: number) => {
                            const docType = getDocTypeDetails(item.attachment.name, item.attachment.mime);
                            return (
                              <div
                                key={`${item.messageId}-${idx}`}
                                onClick={() => {
                                  openDocumentInline(
                                    item.attachment.url,
                                    item.attachment.name,
                                    item.attachment.mime
                                  ).catch((err: any) =>
                                    toastError(err?.message || 'Failed to open document')
                                  );
                                }}
                                className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-850 border border-slate-800/80 flex items-center justify-between gap-2.5 group transition cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-black text-[10px] shrink-0 border ${docType.color}`}>
                                    {docType.label}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-slate-200 truncate group-hover:text-brand-300 transition" title={item.attachment.name}>
                                      {item.attachment.name}
                                    </p>
                                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                      {item.attachment.size ? formatFileSize(item.attachment.size) : 'File'} • {formatDateTime(item.createdAt)}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    downloadDocumentFile(
                                      item.attachment.url,
                                      item.attachment.name,
                                      item.attachment.mime
                                    ).catch((err: any) =>
                                      toastError(err?.message || 'Failed to download document')
                                    );
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
                                  title="Download file"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )
                    )}

                    {/* TAB 3: LINKS */}
                    {infoTab === 'LINKS' && (
                      linkItems.length === 0 ? (
                        <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
                          <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-2.5 text-slate-500">
                            <LinkIcon className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-semibold text-slate-300">No links yet</p>
                          <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">
                            URLs and web links shared in this conversation will appear here.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {linkItems.map((item: any, idx: number) => (
                            <div
                              key={`${item.messageId}-${idx}`}
                              className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-850 border border-slate-800/80 flex items-center justify-between gap-2.5 group transition"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="w-9 h-9 rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30 flex items-center justify-center shrink-0">
                                  <Globe className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">{item.domain}</span>
                                    <span className="text-[9px] text-slate-500">• {formatDateTime(item.createdAt)}</span>
                                  </div>
                                  <a
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-semibold text-slate-200 hover:text-sky-300 truncate block transition mt-0.5"
                                    title={item.url}
                                  >
                                    {item.url}
                                  </a>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(item.url);
                                    success('Link copied to clipboard');
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                                  title="Copy link"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                                  title="Open link"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    )}

                    {/* TAB 4: PINNED */}
                    {infoTab === 'PINNED' && (
                      pinnedItems.length === 0 ? (
                        <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
                          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-2.5 text-amber-400">
                            <Pin className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-semibold text-slate-300">No pinned messages</p>
                          <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">
                            Pin important messages so everyone in the chat can easily find them.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {pinnedItems.map((m: any) => (
                            <div
                              key={m.id}
                              onClick={() => scrollToMessage(m.id)}
                              className="p-2.5 rounded-xl bg-amber-950/20 hover:bg-amber-950/35 border border-amber-500/30 flex items-center justify-between gap-2.5 cursor-pointer group transition"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0 group-hover:scale-110 transition">
                                  <Pin className="w-4 h-4 fill-amber-400/40" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-bold text-amber-400">{m.sender?.fullName || 'User'}</span>
                                    <span className="text-[9px] text-slate-500">• {formatDateTime(m.createdAt)}</span>
                                  </div>
                                  <p className="text-xs text-slate-200 truncate mt-0.5">
                                    {getMessageSnippet(m)}
                                  </p>
                                </div>
                              </div>
                              {(() => {
                                const canUnpin = m.pinnedById ? m.pinnedById === user?.id : (isAdmin || isSuperAdmin);
                                if (!canUnpin) {
                                  return (
                                    <span
                                      className="text-[10px] text-slate-500 italic shrink-0"
                                      title="Only the person who pinned this message can unpin it"
                                    >
                                      Pinner only
                                    </span>
                                  );
                                }
                                return (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleTogglePin(m.id);
                                    }}
                                    disabled={togglingPinId === m.id}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition cursor-pointer shrink-0"
                                    title="Unpin message"
                                  >
                                    <PinOff className="w-3.5 h-3.5" />
                                  </button>
                                );
                              })()}
                            </div>
                          ))}
                        </div>
                      )
                    )}

                    {/* TAB 5: MEMBERS (for Groups & Projects) */}
                    {infoTab === 'MEMBERS' && activeConversation.type !== 'DIRECT' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-300">
                            {activeConversation.memberships?.length || 0} Participants
                          </span>
                          {(isAdmin || isSuperAdmin || isSupervisor) && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsAddMemberMode(true);
                                setAddMemberIds([]);
                                setIsMembersModalOpen(true);
                              }}
                              className="text-[11px] font-bold text-brand-400 hover:text-brand-300 flex items-center gap-1 cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" /> Add
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={drawerMemberSearch}
                          onChange={(e) => setDrawerMemberSearch(e.target.value)}
                          placeholder="Search participants..."
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                        />

                        <div className="space-y-1.5 max-h-72 overflow-y-auto">
                          {(activeConversation.memberships || [])
                            .filter((m: any) =>
                              !drawerMemberSearch ||
                              m.user?.fullName?.toLowerCase().includes(drawerMemberSearch.toLowerCase()) ||
                              m.user?.email?.toLowerCase().includes(drawerMemberSearch.toLowerCase())
                            )
                            .map((m: any) => (
                              <div
                                key={m.userId}
                                className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {m.user?.avatarUrl ? (
                                    <img
                                      src={m.user.avatarUrl}
                                      alt={m.user.fullName}
                                      className="w-7 h-7 rounded-lg object-cover border border-brand-500/30 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-lg bg-brand-700/60 flex items-center justify-center font-bold text-[10px] text-white shrink-0 avatar-badge chat-avatar-badge">
                                      <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(m.user?.fullName || 'User')}</span>
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-200 truncate">
                                      {m.user?.fullName} {m.userId === user?.id && <span className="text-[10px] text-brand-400">(You)</span>}
                                    </p>
                                    <p className="text-[10px] text-slate-400 truncate">{m.user?.jobTitle || m.user?.role}</p>
                                  </div>
                                </div>
                                {m.user?.role === 'ADMIN' && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                                    Admin
                                  </span>
                                )}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/50 dark:bg-slate-900/90 relative select-none border-b-6 border-brand-500">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center mb-5 text-slate-400 dark:text-slate-500 shadow-inner">
                <MessageSquare className="w-10 h-10 sm:w-12 sm:h-12 stroke-[1.5]" />
              </div>
              <h2 className="text-xl sm:text-2xl font-light text-slate-800 dark:text-slate-200 tracking-tight">
                HROS Web Chat
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-sm leading-relaxed">
                Send and receive real-time messages with your team across your entire HR workspace.
              </p>

              <div className="absolute bottom-6 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 font-normal">
                <Lock className="w-3.5 h-3.5" />
                <span>End-to-end team collaboration</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Create Group Chat */}
      {(isAdmin || isSuperAdmin || isSupervisor) && (
        <Modal
          isOpen={isGroupModalOpen}
          onClose={() => !creatingGroup && setIsGroupModalOpen(false)}
          title="Create Group Chat"
          description="Assemble a team channel for collaborative multi-person discussions"
        >
        <form onSubmit={handleCreateGroupChat} noValidate className="space-y-4">
          <Input
            label="Group Channel Title"
            required
            value={groupTitle}
            onChange={(e) => {
              setGroupTitle(e.target.value);
              if (groupTitleError && e.target.value.trim()) setGroupTitleError('');
            }}
            error={groupTitleError}
            placeholder="e.g. Design & Frontend, Sprint Alpha, Management"
            icon={<Hash className="w-4 h-4" />}
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Select Group Members ({selectedGroupMemberIds.length} selected)
              </label>
              {selectedGroupMemberIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedGroupMemberIds([])}
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <Input
              placeholder="Search colleagues to add..."
              value={groupSearch}
              onChange={(e) => setGroupSearch(e.target.value)}
              icon={<Search className="w-4 h-4" />}
            />

            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 border border-slate-800/80 rounded-xl p-2 bg-slate-950/60">
              {teamMembers.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No team members available</p>
              ) : (
                teamMembers
                  .filter((m) => {
                    if (
                      isDeptSupervisor &&
                      m.role !== 'ADMIN' &&
                      (m.department || '').trim().toLowerCase() !== userDeptLower
                    ) {
                      return false;
                    }
                    if (!groupSearch.trim()) return true;
                    const q = groupSearch.toLowerCase();
                    return (
                      m.fullName.toLowerCase().includes(q) ||
                      m.email.toLowerCase().includes(q) ||
                      (m.department && m.department.toLowerCase().includes(q))
                    );
                  })
                  .map((m) => {
                    const isSelected = selectedGroupMemberIds.includes(m.id);
                    return (
                      <div
                        key={m.id}
                        onClick={() => toggleGroupMemberSelection(m.id)}
                        className={`p-2 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-brand-950/60 border-brand-500/80'
                            : 'bg-slate-900 border-slate-800/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.avatarUrl ? (
                            <img
                              src={m.avatarUrl}
                              alt={m.fullName}
                              className="chat-msg-avatar-img w-8 h-8 rounded-xl object-cover shrink-0"
                            />
                          ) : (
                            <div className="chat-msg-avatar w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 shadow-xs avatar-badge chat-avatar-badge">
                              <span className="chat-msg-avatar-text font-black text-xs text-white avatar-badge chat-avatar-initials" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(m.fullName)}</span>
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{m.fullName}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {m.role === 'ADMIN'
                                ? (!m.jobTitle || m.jobTitle === 'Team Member' ? 'Admin' : m.jobTitle)
                                : (m.jobTitle && m.jobTitle !== 'Team Member'
                                    ? m.jobTitle
                                    : m.department || m.email)}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`w-5 h-5 rounded-lg flex items-center justify-center transition shrink-0 ml-2 ${
                            isSelected
                              ? 'bg-brand-500 text-brand-text'
                              : 'border border-slate-700 bg-slate-800'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsGroupModalOpen(false)}
              disabled={creatingGroup}
              className="shrink-0 whitespace-nowrap"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={creatingGroup}
              icon={<Users className="w-4 h-4" />}
            >
              Create Group Chat ({selectedGroupMemberIds.length + 1} Members)
            </Button>
          </div>
        </form>
      </Modal>
      )}

      {/* Modal: View & Manage Group Members */}
      <Modal
        isOpen={isMembersModalOpen && !!activeConversation}
        onClose={() => setIsMembersModalOpen(false)}
        title={
          !activeConversation
            ? 'Group Members'
            : activeConversation.type === 'PROJECT'
            ? `${getConversationTitle(activeConversation)} Members`
            : `${getConversationTitle(activeConversation)} - Group Members`
        }
        description={`${activeConversation?.memberships?.length || 0} participants currently in this conversation`}
      >
        <div className="space-y-4">
          {!isAddMemberMode ? (
            <>
              {/* Member List */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {activeConversation?.memberships?.map((m: any) => {
                  const isCurrent = m.userId === user?.id;
                  return (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {m.user?.avatarUrl ? (
                          <img
                            src={m.user.avatarUrl}
                            alt={m.user.fullName}
                            className="chat-msg-avatar-img w-9 h-9 rounded-xl object-cover shrink-0"
                          />
                        ) : (
                          <div className="chat-msg-avatar w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 shadow-xs avatar-badge chat-avatar-badge">
                            <span className="chat-msg-avatar-text font-black text-xs text-white avatar-badge chat-avatar-initials" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(m.user?.fullName || 'HR')}</span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-white truncate">
                              {m.user?.fullName}
                            </p>
                            {isCurrent && (
                              <span className="text-[10px] text-brand-400 font-bold">(You)</span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 truncate">
                            {m.user?.role === 'ADMIN'
                              ? (!m.user?.jobTitle || m.user.jobTitle === 'Team Member' ? 'Admin' : m.user.jobTitle)
                              : (m.user?.jobTitle && m.user.jobTitle !== 'Team Member'
                                  ? m.user.jobTitle
                                  : (m.user?.department || m.user?.email || 'User'))}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          m.user?.role === 'ADMIN'
                            ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30'
                            : m.user?.isSupervisor
                            ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {m.user?.role === 'ADMIN' ? 'ADMIN' : m.user?.isSupervisor ? 'SUPERVISOR' : 'USER'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                {activeConversation?.type === 'GROUP' && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleLeaveGroup}
                    isLoading={leavingGroup}
                    icon={<LogOut className="w-3.5 h-3.5" />}
                  >
                    Leave Group
                  </Button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {(isAdmin || isSuperAdmin || isSupervisor) && availableToAdd.length > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setIsAddMemberMode(true)}
                      icon={<UserPlus className="w-3.5 h-3.5" />}
                    >
                      Add Members
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsMembersModalOpen(false)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Add Colleagues Mode */}
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  Select team members to add to <strong>{getConversationTitle(activeConversation)}</strong>:
                </p>

                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 border border-slate-800 rounded-xl p-2 bg-slate-950/60">
                  {availableToAdd.map((m) => {
                    const isSelected = addMemberIds.includes(m.id);
                    return (
                      <div
                        key={m.id}
                        onClick={() => toggleAddMemberSelection(m.id)}
                        className={`p-2 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-brand-950/60 border-brand-500/80'
                            : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.avatarUrl ? (
                            <img
                              src={m.avatarUrl}
                              alt={m.fullName}
                              className="chat-msg-avatar-img w-8 h-8 rounded-xl object-cover shrink-0"
                            />
                          ) : (
                            <div className="chat-msg-avatar w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 shadow-xs avatar-badge chat-avatar-badge">
                              <span className="chat-msg-avatar-text font-black text-xs text-white avatar-badge chat-avatar-initials" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(m.fullName)}</span>
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{m.fullName}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {m.role === 'ADMIN'
                                ? (!m.jobTitle || m.jobTitle === 'Team Member' ? 'Admin' : m.jobTitle)
                                : (m.jobTitle && m.jobTitle !== 'Team Member'
                                    ? m.jobTitle
                                    : m.department || m.email)}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`w-5 h-5 rounded-lg flex items-center justify-center transition shrink-0 ml-2 ${
                            isSelected
                              ? 'bg-brand-500 text-brand-text'
                              : 'border border-slate-700 bg-slate-800'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsAddMemberMode(false);
                      setAddMemberIds([]);
                    }}
                    disabled={addingMembers}
                  >
                    Back
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleAddMembersToGroup}
                    isLoading={addingMembers}
                    disabled={addMemberIds.length === 0}
                    icon={<UserPlus className="w-3.5 h-3.5" />}
                  >
                    Add {addMemberIds.length} Member{addMemberIds.length === 1 ? '' : 's'}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Delete Message Confirmation Modal */}
      <Modal
        isOpen={deleteModal.isOpen}
        onClose={() => !deletingMessage && setDeleteModal({ isOpen: false, message: null })}
        title="Delete Message"
        description="Are you sure you want to delete this message?"
        maxWidth="sm"
      >
        {deleteModal.message && (() => {
          const isSender = deleteModal.message.senderId === user?.id;
          const isAlreadyDeleted = Boolean(deleteModal.message.isDeleted) || deleteModal.message.content === 'This message was deleted';
          const canDeleteForEveryone = isSender && !isAlreadyDeleted;

          return (
            <div className="space-y-4 pt-2">
              <p className="text-xs text-slate-300 leading-relaxed">
                {canDeleteForEveryone
                  ? 'You can delete this message for everyone in this conversation, or delete it just for yourself.'
                  : isAlreadyDeleted
                  ? 'Remove this deleted message notice from your chat view?'
                  : 'Delete this received message from your chat view? (This will remove it for you only).'}
              </p>

              <div className="flex flex-col gap-2 pt-2">
                {canDeleteForEveryone && (
                  <Button
                    variant="danger"
                    size="md"
                    isLoading={deletingMessage}
                    onClick={() => handleDeleteMessage('for_everyone')}
                  >
                    Delete for Everyone
                  </Button>
                )}
                <Button
                  variant={canDeleteForEveryone ? 'outline' : 'danger'}
                  size="md"
                  isLoading={deletingMessage}
                  onClick={() => handleDeleteMessage('for_me')}
                >
                  Delete for Me
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={deletingMessage}
                  onClick={() => setDeleteModal({ isOpen: false, message: null })}
                >
                  Cancel
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Forward Message Modal */}
      <Modal
        isOpen={forwardModal.isOpen}
        onClose={() => !forwarding && setForwardModal({ isOpen: false, message: null })}
        title="Forward Message"
        description="Share this message with colleagues or group channels"
        maxWidth="md"
      >
        {forwardModal.message && (
          <div className="space-y-3 pt-1">
            {/* Snippet Preview */}
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5">
              <Forward className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-bold text-sky-400 block mb-0.5">
                  {forwardModal.message.sender?.fullName || 'User'}
                </span>
                <p className="text-xs text-slate-200 line-clamp-2">
                  {forwardModal.message.isDeleted ? 'This message was deleted' : getMessageSnippet(forwardModal.message)}
                </p>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Search chats..."
                value={forwardSearch}
                onChange={(e) => setForwardSearch(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
              />
            </div>

            {/* Conversation Selection List */}
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 border border-slate-800 rounded-xl p-2 bg-slate-950/60">
              {conversations
                .filter((c) => {
                  if (!forwardSearch.trim()) return true;
                  const q = forwardSearch.toLowerCase();
                  const title = getConversationTitle(c).toLowerCase();
                  return title.includes(q);
                })
                .map((conv) => {
                  const isSelected = forwardTargetIds.includes(conv.id);
                  const title = getConversationTitle(conv);
                  const isDirect = conv.type === 'DIRECT';
                  const otherMember = isDirect ? getOtherDirectMember(conv) : null;
                  const isOnline = otherMember ? isUserOnline(otherMember.id) : false;

                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                        setForwardTargetIds((prev) =>
                          prev.includes(conv.id) ? prev.filter((id) => id !== conv.id) : [...prev, conv.id]
                        );
                      }}
                      className={`p-2 rounded-xl border transition flex items-center justify-between cursor-pointer select-none ${
                        isSelected
                          ? 'bg-brand-950/60 border-brand-500/80 shadow-xs'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isDirect ? (
                          otherMember?.avatarUrl ? (
                            <img
                              src={otherMember.avatarUrl}
                              alt={title}
                              className="w-8 h-8 rounded-xl object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 bg-brand-600 text-white avatar-badge chat-avatar-badge">
                              <span className="text-white avatar-badge chat-avatar-initials font-bold" data-avatar-initials="true" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>{getInitials(title)}</span>
                            </div>
                          )
                        ) : (
                          <div className="w-8 h-8 rounded-xl bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                            {title}
                            {isDirect && isOnline && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title="Online" />
                            )}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {isDirect ? otherMember?.jobTitle || otherMember?.department || 'Direct Message' : 'Group Channel'}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-lg flex items-center justify-center transition shrink-0 ml-2 ${
                          isSelected
                            ? 'bg-brand-500 text-brand-text'
                            : 'border border-slate-700 bg-slate-800'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setForwardModal({ isOpen: false, message: null })}
                disabled={forwarding}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleForwardMessage}
                isLoading={forwarding}
                disabled={forwardTargetIds.length === 0}
                icon={<Forward className="w-3.5 h-3.5" />}
              >
                Forward {forwardTargetIds.length > 0 ? `(${forwardTargetIds.length})` : ''}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Image Preview Lightbox Modal */}
      <Modal
        isOpen={!!activeImagePreview}
        onClose={() => setActiveImagePreview(null)}
        title={activeImagePreview?.name || 'Image Preview'}
        description="Full-resolution image preview"
        maxWidth="2xl"
      >
        {activeImagePreview && (
          <div className="space-y-4">
            <div className="max-h-[70vh] flex items-center justify-center overflow-auto rounded-xl bg-slate-950/90 border border-slate-800 p-2">
              <img
                src={activeImagePreview.url}
                alt={activeImagePreview.name}
                className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg shadow-2xl"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-800">
              <span className="text-xs text-slate-400 truncate min-w-0 flex-1">
                {activeImagePreview.name}
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <a
                  href={activeImagePreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition font-medium whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" /> Open in New Tab
                </a>
                <button
                  type="button"
                  onClick={() =>
                    downloadDocumentFile(
                      activeImagePreview.url,
                      activeImagePreview.name || 'image'
                    ).catch((err: any) =>
                      toastError(err?.message || 'Failed to download image')
                    )
                  }
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-xs !text-white transition font-semibold whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" /> Download
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Full WhatsApp Emoji Picker for Reactions */}
      {fullReactionPickerMessageId && (
        <WhatsAppEmojiPicker
          isOpen={!!fullReactionPickerMessageId}
          onClose={() => setFullReactionPickerMessageId(null)}
          onEmojiSelect={(emoji) => {
            handleReaction(fullReactionPickerMessageId, emoji);
            setFullReactionPickerMessageId(null);
          }}
          position="modal"
          title="React with Emoji"
        />
      )}

      {/* WhatsApp Reactions Detail Modal (User List & Remove Action) */}
      {reactionsModalMessage && activeReactionsMessage && (
        <WhatsAppReactionsModal
          isOpen={!!reactionsModalMessage}
          onClose={() => setReactionsModalMessage(null)}
          reactions={activeReactionsMessage.reactions || []}
          currentUserId={user?.id}
          onRemoveReaction={(emoji) => {
            handleReaction(activeReactionsMessage.id, emoji);
          }}
        />
      )}
    </div>
  );
}
