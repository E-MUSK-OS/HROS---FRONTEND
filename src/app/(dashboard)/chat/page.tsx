'use client';

import React, { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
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
} from 'lucide-react';

interface ParsedAttachment {
  url: string;
  name: string;
  size?: number;
  mime?: string;
  type: 'image' | 'video' | 'audio' | 'pdf' | 'file';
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

  const ext = (name.split('.').pop() || '').toLowerCase();
  let type: ParsedAttachment['type'] = 'file';

  if (
    (mime && mime.startsWith('image/')) ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)
  ) {
    type = 'image';
  } else if (
    (mime && mime.startsWith('video/')) ||
    ['mp4', 'webm', 'ogg', 'mov', 'm4v', 'avi', 'mkv'].includes(ext)
  ) {
    type = 'video';
  } else if (
    (mime && mime.startsWith('audio/')) ||
    ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)
  ) {
    type = 'audio';
  } else if (mime === 'application/pdf' || ext === 'pdf') {
    type = 'pdf';
  }

  return { url, name, size, mime, type };
}

function getMessageSnippet(msg: any): string {
  if (!msg) return '';
  if (msg.attachmentUrl) {
    try {
      const parsed = JSON.parse(msg.attachmentUrl);
      const attName = parsed.name || 'File';
      if (parsed.mime?.startsWith('image/') || attName.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)) {
        return `📷 Photo${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
      }
      if (parsed.mime?.startsWith('video/') || attName.match(/\.(mp4|webm|mov)$/i)) {
        return `🎬 Video${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
      }
      return `📎 ${attName}${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
    } catch {
      return `📎 Attachment${msg.content && msg.content !== 'Sent an attachment' ? ` • ${msg.content}` : ''}`;
    }
  }
  return msg.content || '';
}

export default function ChatPage() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket, isConnected, isUserOnline } = useSocket();
  const { success, error: toastError } = useToast();
  const [typingUser, setTypingUser] = useState<string | null>(null);

  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<any | null>(null);

  // Helper to select a conversation, keep window tracking updated, and sync URL
  const selectConversation = (conv: any) => {
    setActiveConversation(conv);
    if (conv?.id) {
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
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  // Tab filter: 'ALL' | 'GROUP'
  const [activeTab, setActiveTab] = useState<'ALL' | 'GROUP'>('ALL');
  const [searchFilter, setSearchFilter] = useState('');
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({});

  // All team members (all colleagues in workspace)
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);

  // Group Chat Modal State
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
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
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeImagePreview, setActiveImagePreview] = useState<{ url: string; name: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load conversations & team members
  const fetchData = async () => {
    try {
      setLoadingConversations(true);
      setLoadingTeam(true);

      const [convRes, userRes] = await Promise.all([
        api.conversations.list(),
        api.users.selectList(),
      ]);

      const convs = convRes.conversations || [];
      const members = (userRes.users || []).filter((u: any) => u.id !== user?.id);

      setConversations(convs);
      setTeamMembers(members);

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

      // Auto-select initial conversation if none selected
      if (!activeConversation) {
        if (convs.length > 0) {
          selectConversation(convs[0]);
        } else if (members.length > 0) {
          // Open direct chat with first colleague
          openDirectWithUser(members[0], convs);
        }
      }
    } catch (err: any) {
      console.error('Failed to load chat data', err);
    } finally {
      setLoadingConversations(false);
      setLoadingTeam(false);
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchData();
    }
  }, [user?.id]);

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

    const fetchMessages = async () => {
      try {
        setLoadingMessages(true);
        const res = await api.conversations.getMessages(activeConversation.id);
        setMessages(res.messages || []);

        // Join room in Socket.IO and mark messages as seen
        if (socket && isConnected) {
          socket.emit('join_conversation', activeConversation.id);
          socket.emit('mark_seen', { conversationId: activeConversation.id });
        }
        api.conversations.markAsRead(activeConversation.id).catch(() => {});
      } catch (err: any) {
        toastError(err.message || 'Failed to load messages');
      } finally {
        setLoadingMessages(false);
      }
    };

    fetchMessages();

    return () => {
      if (socket && isConnected) {
        socket.emit('leave_conversation', activeConversation.id);
      }
    };
  }, [activeConversation?.id, socket, isConnected]);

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
        // Since user is inside this conversation, acknowledge on server to mark read and seen
        if (msg.senderId !== user?.id) {
          socket.emit('mark_seen', { conversationId: msg.conversationId });
          api.conversations.markAsRead(msg.conversationId).catch(() => {});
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

    socket.on('new_message', handleNewMessage);
    socket.on('messages_seen', handleMessagesSeen);
    socket.on('chat_notification', handleChatNotification);
    socket.on('new_conversation', handleNewConversation);
    socket.on('members_updated', handleMembersUpdated);
    socket.on('user_typing', handleUserTyping);

    return () => {
      clearTimeout(typingTimeout);
      socket.off('new_message', handleNewMessage);
      socket.off('messages_seen', handleMessagesSeen);
      socket.off('chat_notification', handleChatNotification);
      socket.off('new_conversation', handleNewConversation);
      socket.off('members_updated', handleMembersUpdated);
      socket.off('user_typing', handleUserTyping);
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

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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

    if (file.size > 25 * 1024 * 1024) {
      toastError('File size exceeds the 25MB limit');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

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
          if (file.size > 25 * 1024 * 1024) {
            toastError('File size exceeds the 25MB limit');
            return;
          }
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !stagedFile) || !activeConversation?.id) return;

    try {
      setSending(true);
      let attachmentPayload: string | undefined = undefined;

      if (stagedFile) {
        setUploadingAttachment(true);
        const uploadRes = await api.uploads.upload(stagedFile, 'CHAT', activeConversation.id);
        const attachment = uploadRes.attachment;
        attachmentPayload = JSON.stringify({
          url: attachment.fileUrl,
          name: attachment.fileName || stagedFile.name,
          size: attachment.fileSize || stagedFile.size,
          mime: attachment.mimeType || stagedFile.type,
        });
      }

      const text = newMessage.trim();
      setNewMessage('');
      clearStagedFile();

      await api.conversations.sendMessage(activeConversation.id, {
        content: text,
        attachmentUrl: attachmentPayload,
      });
    } catch (err: any) {
      toastError(err.message || 'Failed to send message');
    } finally {
      setSending(false);
      setUploadingAttachment(false);
    }
  };

  const handleCreateGroupChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim()) {
      toastError('Please enter a group title');
      return;
    }
    if (selectedGroupMemberIds.length === 0) {
      toastError('Please select at least one colleague to add to the group');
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
    const lastMsg = existingConv?.messages?.[0];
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

  // Search filter for direct users
  const filteredDirectUsers = sortedDirectUsers.filter(({ member, lastMsg }) => {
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
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    const title = getConversationTitle(c).toLowerCase();
    const lastMsg = c.messages?.[0]?.content?.toLowerCase() || '';
    return title.includes(q) || lastMsg.includes(q);
  });

  // Filter team members not already in the active group for the "Add Members" modal
  const existingMemberIds = new Set(activeConversation?.memberships?.map((m: any) => m.userId) || []);
  const availableToAdd = teamMembers.filter((m) => !existingMemberIds.has(m.id));

  return (
    <div className="h-[calc(100vh-140px)] flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-brand-400" />
            Chat & Collaboration
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {isAdmin || isSuperAdmin
              ? 'Click any colleague below for instant 1-on-1 direct messaging, or create a group channel'
              : 'Click any colleague below for instant 1-on-1 direct messaging'}
          </p>
        </div>

        {/* Group Chat Button - Only for Admins */}
        {(isAdmin || isSuperAdmin) && (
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

      {/* Main Chat Interface */}
      <div className="flex-1 flex bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl min-h-[500px]">
        {/* Conversations Sidebar (Full width on mobile when no chat active, hidden on mobile when active) */}
        <div className={`w-full md:w-80 border-r border-slate-800 flex flex-col bg-slate-950/70 shrink-0 ${activeConversation ? 'hidden md:flex' : 'flex'}`}>
          {/* Tabs Filter */}
          <div className="p-3 border-b border-slate-800 space-y-2.5">
            <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-[11px] font-bold">
              <button
                onClick={() => setActiveTab('ALL')}
                className={`py-1.5 rounded-lg transition text-center ${
                  activeTab === 'ALL'
                    ? 'bg-brand-600 text-brand-text shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setActiveTab('GROUP')}
                className={`py-1.5 rounded-lg transition text-center flex items-center justify-center gap-1 ${
                  activeTab === 'GROUP'
                    ? 'bg-brand-600 text-brand-text shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3 h-3" />
                Groups ({groupConversations.length})
              </button>
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  activeTab === 'GROUP'
                    ? 'Search group channels...'
                    : 'Search conversations or colleagues...'
                }
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 transition"
              />
            </div>
          </div>

          {/* Conversations List Area */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingTeam && loadingConversations ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-14 bg-slate-800/40 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : (
              <>
                {/* DIRECT USERS LIST (All Colleagues directly shown) */}
                {activeTab === 'ALL' && (
                  <div>
                    {filteredGroups.length > 0 && (
                      <p className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span>Direct Messages</span>
                        <span>{filteredDirectUsers.length}</span>
                      </p>
                    )}

                    {filteredDirectUsers.length === 0 ? (
                      <div className="text-center py-10 px-4">
                        <User className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                        <p className="text-xs text-slate-400 font-medium">No colleagues found</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {searchFilter ? 'Try another search term' : 'No other team members available'}
                        </p>
                      </div>
                    ) : (
                      filteredDirectUsers.map(({ member, lastMsg, isSelected, existingConv }) => (
                        <button
                          key={member.id}
                          onClick={() => openDirectWithUser(member)}
                          className={`chat-conv-item w-full text-left p-2.5 rounded-xl transition flex items-center gap-3 mb-1 ${
                            isSelected
                              ? 'chat-conv-active bg-brand-600 shadow-md ring-1 ring-white/20'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {/* Avatar with Status Indicator */}
                          <div className="relative shrink-0">
                            {member.avatarUrl && !avatarErrors[member.id] ? (
                              <img
                                src={member.avatarUrl}
                                alt={member.fullName}
                                onError={() => setAvatarErrors((prev) => ({ ...prev, [member.id]: true }))}
                                className={`w-10 h-10 rounded-xl object-cover shrink-0 ${
                                  isSelected
                                    ? 'chat-conv-avatar-img border-2 border-white/80 shadow-md ring-2 ring-white/30'
                                    : 'border border-slate-300 dark:border-slate-700 shadow-xs'
                                }`}
                              />
                            ) : (
                              <div
                                className={`chat-conv-avatar-box w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                                  isSelected
                                    ? 'border border-white/40 shadow-xs'
                                    : 'border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <span className="chat-avatar-text font-black text-xs">
                                  {getInitials(member.fullName)}
                                </span>
                              </div>
                            )}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 ${
                                isSelected ? 'border-brand-600' : 'border-white dark:border-slate-900'
                              } ${
                                isUserOnline(member.id)
                                  ? 'bg-emerald-400 animate-pulse ring-2 ring-emerald-500/30'
                                  : 'bg-slate-400 dark:bg-slate-500'
                              }`}
                              title={isUserOnline(member.id) ? 'Online now (Socket.IO)' : 'Offline'}
                            />
                          </div>

                          {/* Member info & last message preview */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p
                                className={`text-xs font-bold truncate ${
                                  isSelected
                                    ? 'chat-conv-name-active text-white'
                                    : 'chat-conv-name-inactive text-slate-900 dark:text-white'
                                }`}
                              >
                                {member.fullName}
                              </p>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {existingConv?.unreadCount > 0 && !isSelected && (
                                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-brand-500 text-white shadow-xs animate-pulse">
                                    {existingConv.unreadCount}
                                  </span>
                                )}
                                {member.role === 'ADMIN' && (
                                  <span
                                    className={`text-[9px] px-1.5 py-0.2 rounded font-semibold uppercase ${
                                      isSelected
                                        ? 'bg-white/20 text-white border border-white/30'
                                        : 'bg-brand-950 text-brand-300 border border-brand-800/60'
                                    }`}
                                  >
                                    Admin
                                  </span>
                                )}
                              </div>
                            </div>

                            <p
                              className={`text-[11px] truncate mt-0.5 flex items-center ${
                                isSelected
                                  ? 'chat-conv-snippet-active text-blue-100 dark:text-blue-100'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {lastMsg ? (
                                <>
                                  {lastMsg.senderId === user?.id && (
                                    <CheckCheck
                                      className={`w-3.5 h-3.5 inline shrink-0 mr-1 ${
                                        lastMsg.isSeen
                                          ? 'text-[#0284C7] dark:text-[#38BDF8] stroke-[2.5]'
                                          : isSelected
                                          ? 'text-blue-200 stroke-[2]'
                                          : 'text-slate-400 dark:text-slate-500 stroke-[1.8]'
                                      }`}
                                    />
                                  )}
                                  <span className="truncate">{getMessageSnippet(lastMsg)}</span>
                                </>
                              ) : (
                                <span className={`italic truncate ${isSelected ? 'text-blue-200/90' : 'text-slate-500 dark:text-slate-400'}`}>
                                  {member.jobTitle || member.department || 'Click to message'}
                                </span>
                              )}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {/* GROUP CHATS LIST */}
                {(activeTab === 'GROUP' || activeTab === 'ALL') && (
                  <div className={activeTab === 'ALL' ? 'mt-3 pt-3 border-t border-slate-800/60' : ''}>
                    {activeTab === 'ALL' && (
                      <p className="px-2 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span>Group Channels</span>
                        <span>{filteredGroups.length}</span>
                      </p>
                    )}

                    {filteredGroups.length === 0 ? (
                      activeTab === 'GROUP' && (
                        <div className="text-center py-10 px-4">
                          <Users className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                          <p className="text-xs text-slate-400 font-medium">No group channels</p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            {isAdmin || isSuperAdmin
                              ? 'Click "Create Group Chat" above to start a team channel'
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
                            className={`chat-conv-item w-full text-left p-2.5 rounded-xl transition flex items-center gap-3 mb-1 ${
                              isSelected
                                ? 'chat-conv-active bg-brand-600 shadow-md ring-1 ring-white/20'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'chat-conv-avatar-box border border-white/40 shadow-xs'
                                  : isProject
                                  ? 'bg-indigo-950/80 text-indigo-300 border border-indigo-800'
                                  : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800'
                              }`}
                            >
                              {isProject ? <Hash className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <p
                                  className={`text-xs font-bold truncate ${
                                    isSelected
                                      ? 'chat-conv-name-active text-white'
                                      : 'chat-conv-name-inactive text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {title}
                                </p>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {conv.unreadCount > 0 && !isSelected && (
                                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-brand-500 text-white shadow-xs animate-pulse">
                                      {conv.unreadCount}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[9px] px-1.5 py-0.2 rounded font-semibold uppercase ${
                                      isSelected
                                        ? 'bg-white/20 text-white border border-white/30'
                                        : isProject
                                        ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/60'
                                        : 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                                    }`}
                                  >
                                    {isProject ? 'Project' : 'Group'}
                                  </span>
                                </div>
                              </div>

                              <p
                                className={`text-[11px] truncate mt-0.5 flex items-center ${
                                  isSelected
                                    ? 'chat-conv-snippet-active text-blue-100 dark:text-blue-100'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {lastMsg ? (
                                  <>
                                    {lastMsg.senderId === user?.id && (
                                      <CheckCheck
                                        className={`w-3.5 h-3.5 inline shrink-0 mr-1 ${
                                          lastMsg.isSeen
                                            ? 'text-[#0284C7] dark:text-[#38BDF8] stroke-[2.5]'
                                            : isSelected
                                            ? 'text-blue-200 stroke-[2]'
                                            : 'text-slate-400 dark:text-slate-500 stroke-[1.8]'
                                        }`}
                                      />
                                    )}
                                    {lastMsg.senderId !== user?.id && lastMsg.sender?.fullName && (
                                      <span className={`font-semibold mr-1 ${isSelected ? 'text-white' : ''}`}>
                                        {lastMsg.sender.fullName}:
                                      </span>
                                    )}
                                    <span className="truncate">{getMessageSnippet(lastMsg)}</span>
                                  </>
                                ) : (
                                  <span className={`truncate ${isSelected ? 'text-blue-200/90' : 'text-slate-500 dark:text-slate-400'}`}>
                                    {`${conv.memberships?.length || 0} participants`}
                                  </span>
                                )}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Message Area (Full width on mobile when chat active, hidden on mobile when viewing list) */}
        <div className={`flex-1 flex flex-col bg-slate-900/90 min-w-0 ${!activeConversation ? 'hidden md:flex' : 'flex'}`}>
          {activeConversation ? (
            <>
              {/* Active Chat Header */}
              <div className="h-16 border-b border-slate-800 px-3 sm:px-6 flex items-center justify-between bg-slate-950/60">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => selectConversation(null)}
                    className="md:hidden p-1.5 -ml-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition shrink-0"
                    title="Back to conversations"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="shrink-0">
                    {activeConversation.type === 'DIRECT' ? (
                      (() => {
                        const otherMember = getOtherDirectMember(activeConversation);
                        return otherMember?.avatarUrl && !avatarErrors[otherMember.id] ? (
                          <img
                            src={otherMember.avatarUrl}
                            alt={otherMember.fullName}
                            onError={() => setAvatarErrors((prev) => ({ ...prev, [otherMember.id]: true }))}
                            className="chat-msg-avatar-img w-10 h-10 rounded-xl object-cover border-2 border-brand-500/40 shadow-sm shrink-0"
                          />
                        ) : (
                          <div className="chat-msg-avatar w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shadow-sm border border-white/20 shrink-0">
                            <span className="chat-msg-avatar-text text-white font-black">{getInitials(getConversationTitle(activeConversation))}</span>
                          </div>
                        );
                      })()
                    ) : activeConversation.type === 'PROJECT' ? (
                      <div className="w-10 h-10 rounded-xl bg-indigo-950 text-indigo-300 border border-indigo-800 flex items-center justify-center shrink-0">
                        <Hash className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-white truncate">
                        {getConversationTitle(activeConversation)}
                      </h3>
                      {activeConversation.type !== 'DIRECT' && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            activeConversation.type === 'PROJECT'
                              ? 'bg-indigo-950 text-indigo-300 border border-indigo-800'
                              : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          }`}
                        >
                          {activeConversation.type === 'PROJECT'
                            ? 'Project Channel'
                            : 'Group Chat'}
                        </span>
                      )}
                    </div>

                    {activeConversation.type === 'DIRECT' ? (
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isUserOnline(getOtherDirectMember(activeConversation)?.id)
                              ? 'bg-emerald-400 animate-pulse'
                              : 'bg-slate-500'
                          }`}
                        />
                        <p className="text-[11px] text-slate-400 truncate">
                          {isUserOnline(getOtherDirectMember(activeConversation)?.id) ? (
                            <span className="text-emerald-400 font-medium">Online now</span>
                          ) : (
                            getOtherDirectMember(activeConversation)?.jobTitle ||
                            getOtherDirectMember(activeConversation)?.department ||
                            'Offline'
                          )}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        {activeConversation.memberships?.length || 0} participants in conversation
                      </p>
                    )}
                  </div>
                </div>

                {/* Header Controls */}
                <div className="flex items-center gap-3">
                  {/* View Members Button (for Groups & Projects) */}
                  {activeConversation.type !== 'DIRECT' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setIsAddMemberMode(false);
                        setAddMemberIds([]);
                        setIsMembersModalOpen(true);
                      }}
                      icon={<Users className="w-3.5 h-3.5" />}
                    >
                      {activeConversation.memberships?.length || 0} Members
                    </Button>
                  )}

                  {/* Real-time Indicator */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                      }`}
                    />
                    <span className="text-[11px] hidden sm:inline">
                      {isConnected ? 'Real-Time' : 'Connecting...'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {loadingMessages ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-slate-800/40 rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-16">
                    <MessageSquare className="w-10 h-10 text-slate-700 mx-auto mb-2" />
                    <p className="text-xs text-slate-400 font-medium">No messages in this chat yet.</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Type below and press Send to start the conversation!
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.senderId === user?.id;
                    const attachment = parseAttachment(m.attachmentUrl);
                    const hasText = m.content && m.content.trim() && m.content !== 'Sent an attachment';

                    return (
                      <div key={m.id} className={`flex gap-3 ${isMe ? 'justify-end' : 'justify-start'}`}>
                        {!isMe && (
                          m.sender?.avatarUrl && !avatarErrors[`msg_${m.id}`] ? (
                            <img
                              src={m.sender.avatarUrl}
                              alt={m.sender?.fullName || 'User'}
                              onError={() => setAvatarErrors((prev) => ({ ...prev, [`msg_${m.id}`]: true }))}
                              className="chat-msg-avatar-img w-8 h-8 rounded-xl object-cover shrink-0 mt-1 shadow-xs"
                            />
                          ) : (
                            <div className="chat-msg-avatar w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black shrink-0 mt-1 border border-white/20 shadow-xs">
                              <span className="chat-msg-avatar-text font-black text-[10px] tracking-wider text-white">
                                {getInitials(m.sender?.fullName || 'HR')}
                              </span>
                            </div>
                          )
                        )}

                        <div className={`max-w-md ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                          {!isMe && (
                            <div className="flex items-center gap-1.5 mb-1 ml-1">
                              <span className="text-[11px] text-slate-300 font-bold">
                                {m.sender?.fullName}
                              </span>
                              {m.sender?.role && (
                                <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 font-semibold">
                                  {m.sender.role}
                                </span>
                              )}
                            </div>
                          )}

                          <div
                            className={`p-3 rounded-2xl text-xs leading-relaxed ${
                              isMe
                                ? 'bg-brand-600 text-brand-text rounded-tr-none shadow-md shadow-brand-600/20'
                                : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700/60'
                            }`}
                          >
                            {/* Rich Attachment Rendering */}
                            {attachment && (
                              <div className={hasText ? 'mb-2' : ''}>
                                {attachment.type === 'image' && (
                                  <div className="relative group overflow-hidden rounded-xl border border-white/10 max-w-sm">
                                    <img
                                      src={attachment.url}
                                      alt={attachment.name || 'Chat photo'}
                                      className="w-full max-h-72 object-cover rounded-xl cursor-pointer hover:scale-[1.02] transition duration-200"
                                      onClick={() =>
                                        setActiveImagePreview({
                                          url: attachment.url,
                                          name: attachment.name,
                                        })
                                      }
                                      loading="lazy"
                                    />
                                    <div
                                      onClick={() =>
                                        setActiveImagePreview({
                                          url: attachment.url,
                                          name: attachment.name,
                                        })
                                      }
                                      className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                      <span className="px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium backdrop-blur-sm flex items-center gap-1.5 shadow-lg">
                                        <ExternalLink className="w-3 h-3" /> View Full Image
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {attachment.type === 'video' && (
                                  <div className="max-w-sm rounded-xl overflow-hidden border border-white/10 bg-black/40">
                                    <video
                                      src={attachment.url}
                                      controls
                                      preload="metadata"
                                      className="w-full max-h-72 rounded-t-xl bg-black"
                                    />
                                    <div className="p-2 flex items-center justify-between gap-2 text-[11px] bg-slate-950/60">
                                      <span className="truncate text-slate-200 font-medium" title={attachment.name}>
                                        {attachment.name}
                                      </span>
                                      <a
                                        href={attachment.url}
                                        download={attachment.name}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition shrink-0"
                                        title="Download video"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                      </a>
                                    </div>
                                  </div>
                                )}

                                {attachment.type === 'audio' && (
                                  <div className="w-64 max-w-full space-y-1.5">
                                    <audio src={attachment.url} controls className="w-full h-8" />
                                    <div className="flex items-center justify-between text-[10px] text-slate-300/80 px-1">
                                      <span className="truncate max-w-[170px]">{attachment.name}</span>
                                      {attachment.size && <span>{formatFileSize(attachment.size)}</span>}
                                    </div>
                                  </div>
                                )}

                                {(attachment.type === 'pdf' || attachment.type === 'file') && (
                                  <div
                                    className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                                      isMe
                                        ? 'bg-brand-700/60 border-brand-500/40 text-brand-text'
                                        : 'bg-slate-900/80 border-slate-700/80 text-white'
                                    }`}
                                  >
                                    <div
                                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                                        attachment.type === 'pdf'
                                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                          : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                      }`}
                                    >
                                      {attachment.type === 'pdf' ? (
                                        <FileText className="w-5 h-5" />
                                      ) : (
                                        <FileIcon className="w-5 h-5" />
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="font-semibold text-xs truncate" title={attachment.name}>
                                        {attachment.name}
                                      </p>
                                      <p className="text-[10px] opacity-75 mt-0.5">
                                        {attachment.size ? formatFileSize(attachment.size) : 'File attachment'}
                                      </p>
                                    </div>
                                    <a
                                      href={attachment.url}
                                      download={attachment.name}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-2 rounded-lg hover:bg-white/10 transition shrink-0"
                                      title="Download attachment"
                                    >
                                      <Download className="w-4 h-4" />
                                    </a>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Text Content */}
                            {hasText ? <div>{m.content}</div> : !attachment && <div>{m.content}</div>}
                          </div>

                          <div className={`flex items-center gap-1 mt-1 mx-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <span className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">
                              {formatDateTime(m.createdAt)}
                            </span>
                            {isMe && (
                              <span
                                title={m.isSeen ? 'Seen' : 'Delivered (Unseen)'}
                                className="inline-flex items-center ml-0.5"
                              >
                                <CheckCheck
                                  className={`w-3.5 h-3.5 transition-colors duration-200 ${
                                    m.isSeen
                                      ? 'text-[#0284C7] dark:text-[#38BDF8] stroke-[2.5]'
                                      : 'text-slate-400 dark:text-slate-500 stroke-[1.8]'
                                  }`}
                                />
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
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
                    ) : stagedFile.type.startsWith('video/') ? (
                      <div className="w-11 h-11 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                        <Film className="w-5 h-5" />
                      </div>
                    ) : stagedFile.type.startsWith('audio/') ? (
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
                      <span className="flex items-center gap-1.5 text-[11px] text-brand-400 font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
                      </span>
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

              {/* Message Input Bar */}
              <form
                onSubmit={handleSendMessage}
                onPaste={handlePaste}
                className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950/70 flex items-center gap-2 sm:gap-3"
              >
                {/* Hidden File Input */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                  accept="*/*"
                />

                {/* Attachment Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending}
                  className={`p-2.5 rounded-xl border transition flex items-center justify-center shrink-0 ${
                    stagedFile
                      ? 'bg-brand-600/20 border-brand-500/50 text-brand-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 hover:bg-slate-800'
                  }`}
                  title="Attach files, images, videos, audio..."
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => {
                    setNewMessage(e.target.value);
                    if (socket && isConnected && activeConversation?.id) {
                      socket.emit('typing', { conversationId: activeConversation.id, isTyping: true });
                    }
                  }}
                  placeholder={
                    stagedFile
                      ? 'Add a caption (optional)...'
                      : `Message ${getConversationTitle(activeConversation)}...`
                  }
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 transition"
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={sending}
                  disabled={!newMessage.trim() && !stagedFile}
                  icon={<Send className="w-3.5 h-3.5" />}
                >
                  Send
                </Button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center mb-4 text-brand-400">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-white">Select a Colleague or Group</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Click on any team member in the left sidebar to start or continue a 1-on-1 direct conversation.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Create Group Chat */}
      {(isAdmin || isSuperAdmin) && (
        <Modal
          isOpen={isGroupModalOpen}
          onClose={() => !creatingGroup && setIsGroupModalOpen(false)}
          title="Create Group Chat"
          description="Assemble a team channel for collaborative multi-person discussions"
        >
        <form onSubmit={handleCreateGroupChat} className="space-y-4">
          <Input
            label="Group Channel Title"
            required
            value={groupTitle}
            onChange={(e) => setGroupTitle(e.target.value)}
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
                  className="text-[10px] text-rose-400 hover:underline"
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
                            <div className="chat-msg-avatar w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 shadow-xs">
                              <span className="chat-msg-avatar-text font-black text-xs text-white">{getInitials(m.fullName)}</span>
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{m.fullName}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {m.jobTitle || m.department || m.email}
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

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsGroupModalOpen(false)}
              disabled={creatingGroup}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={creatingGroup}
              disabled={!groupTitle.trim() || selectedGroupMemberIds.length === 0}
              icon={<Users className="w-4 h-4" />}
            >
              Create Group Chat ({selectedGroupMemberIds.length + 1})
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
                          <div className="chat-msg-avatar w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 shadow-xs">
                            <span className="chat-msg-avatar-text font-black text-xs text-white">{getInitials(m.user?.fullName || 'HR')}</span>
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
                            {m.user?.jobTitle || m.user?.department || m.user?.email}
                          </p>
                        </div>
                      </div>

                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                        {m.user?.role || 'MEMBER'}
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
                  {(isAdmin || isSuperAdmin) && availableToAdd.length > 0 && (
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
                            <div className="chat-msg-avatar w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-white/20 shadow-xs">
                              <span className="chat-msg-avatar-text font-black text-xs text-white">{getInitials(m.fullName)}</span>
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{m.fullName}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {m.jobTitle || m.department || m.email}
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
            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <span className="text-xs text-slate-400 truncate max-w-md">
                {activeImagePreview.name}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={activeImagePreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
                </a>
                <a
                  href={activeImagePreview.url}
                  download={activeImagePreview.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-xs text-brand-text transition font-semibold"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
