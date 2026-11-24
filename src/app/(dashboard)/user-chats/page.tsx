'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime, formatDate, getInitials } from '@/lib/utils';
import {
  MessagesSquare,
  Search,
  ArrowLeftRight,
  ShieldAlert,
  User,
  Clock,
  MessageSquare,
  FileText,
  AlertCircle,
  Eye,
  CheckCheck,
  CornerDownRight,
  Pin,
  Calendar,
  X,
  ChevronDown,
  Sparkles,
  Paperclip,
  Image as ImageIcon,
  Trash2,
  EyeOff,
} from 'lucide-react';

interface WorkspaceUser {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  email: string;
  department?: string | null;
  jobTitle?: string | null;
  role?: string;
  userCode?: string | null;
}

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

  const urlPath = url.split('?')[0].toLowerCase();
  if (
    url.startsWith('data:image/') ||
    (mime && mime.startsWith('image/')) ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext) ||
    /\.(jpg|jpeg|png|gif|webp|svg|bmp|avif)$/i.test(urlPath)
  ) {
    type = 'image';
  } else if (
    (mime && mime.startsWith('video/')) ||
    ['mp4', 'webm', 'ogg', 'mov', 'm4v', 'avi', 'mkv'].includes(ext) ||
    /\.(mp4|webm|ogg|mov|m4v|avi|mkv)$/i.test(urlPath)
  ) {
    type = 'video';
  } else if (
    (mime && mime.startsWith('audio/')) ||
    ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext) ||
    /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(urlPath)
  ) {
    type = 'audio';
  } else if (mime === 'application/pdf' || ext === 'pdf' || /\.pdf$/i.test(urlPath)) {
    type = 'pdf';
  }

  return { url, name, size, mime, type };
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatChatDateBadge(dateString: string): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today.getTime() - msgDay.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatWhatsAppTime(dateString: string): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
}

export default function UserChatsAuditPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin, loading: authLoading } = useAuth();
  const { error: toastError, info } = useToast();

  // All workspace users for selection
  const [users, setUsers] = useState<WorkspaceUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // User 1 Selection State
  const [user1Query, setUser1Query] = useState('');
  const [selectedUser1, setSelectedUser1] = useState<WorkspaceUser | null>(null);
  const [user1DropdownOpen, setUser1DropdownOpen] = useState(false);

  // User 2 Selection State
  const [user2Query, setUser2Query] = useState('');
  const [selectedUser2, setSelectedUser2] = useState<WorkspaceUser | null>(null);
  const [user2DropdownOpen, setUser2DropdownOpen] = useState(false);

  // Audit Search Results
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [conversation, setConversation] = useState<any | null>(null);
  const [searchedUser1, setSearchedUser1] = useState<WorkspaceUser | null>(null);
  const [searchedUser2, setSearchedUser2] = useState<WorkspaceUser | null>(null);
  const [messages, setMessages] = useState<any[]>([]);

  // In-chat text search filter
  const [chatFilterQuery, setChatFilterQuery] = useState('');

  // View-only Image Preview Modal (Download Strictly Disabled)
  const [activeImagePreview, setActiveImagePreview] = useState<{ url: string; name: string } | null>(null);

  const user1Ref = useRef<HTMLDivElement>(null);
  const user2Ref = useRef<HTMLDivElement>(null);

  // Close image preview on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveImagePreview(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Security Guard: Workspace Admin only, not Master Admin, not regular users
  useEffect(() => {
    if (!authLoading) {
      if (!isAdmin || isSuperAdmin) {
        router.replace(isSuperAdmin ? '/master-admin' : '/dashboard');
      }
    }
  }, [isAdmin, isSuperAdmin, authLoading, router]);

  // Load workspace users list for search suggestions
  useEffect(() => {
    let isMounted = true;
    const fetchUsers = async () => {
      try {
        setLoadingUsers(true);
        const res = await api.users.selectList();
        if (isMounted) {
          const list = (res.users || []).filter((u: any) => u.status !== 'SUSPENDED');
          setUsers(list);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Failed to load workspace members for chat inspection', err);
          toastError('Failed to load team members for chat search');
        }
      } finally {
        if (isMounted) setLoadingUsers(false);
      }
    };

    if (isAdmin && !isSuperAdmin) {
      fetchUsers();
    }
    return () => {
      isMounted = false;
    };
  }, [isAdmin, isSuperAdmin]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (user1Ref.current && !user1Ref.current.contains(e.target as Node)) {
        setUser1DropdownOpen(false);
      }
      if (user2Ref.current && !user2Ref.current.contains(e.target as Node)) {
        setUser2DropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Filtered lists for dropdowns
  const user1Suggestions = useMemo(() => {
    const q = user1Query.toLowerCase().trim();
    return users.filter((u) => {
      if (selectedUser2 && u.id === selectedUser2.id) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        (u.userCode && u.userCode.toLowerCase().includes(q)) ||
        (u.department && u.department.toLowerCase().includes(q))
      );
    });
  }, [users, user1Query, selectedUser2]);

  const user2Suggestions = useMemo(() => {
    const q = user2Query.toLowerCase().trim();
    return users.filter((u) => {
      if (selectedUser1 && u.id === selectedUser1.id) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        (u.userCode && u.userCode.toLowerCase().includes(q)) ||
        (u.department && u.department.toLowerCase().includes(q))
      );
    });
  }, [users, user2Query, selectedUser1]);

  // Swap users
  const handleSwapUsers = () => {
    const tempUser = selectedUser1;
    setSelectedUser1(selectedUser2);
    setSelectedUser2(tempUser);
    setUser1Query('');
    setUser2Query('');
  };

  // Perform secret audit search
  const handleSearchAuditChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedUser1 || !selectedUser2) {
      toastError('Please select both User 1 and User 2 to search their chat');
      return;
    }
    if (selectedUser1.id === selectedUser2.id) {
      toastError('Please choose two different users');
      return;
    }

    try {
      setSearching(true);
      const res = await api.conversations.getUserAuditChat(selectedUser1.id, selectedUser2.id);
      setConversation(res.conversation);
      setSearchedUser1(res.user1 || selectedUser1);
      setSearchedUser2(res.user2 || selectedUser2);
      setMessages(res.messages || []);
      setHasSearched(true);
      setChatFilterQuery('');
    } catch (err: any) {
      toastError(err.message || 'Failed to retrieve chat history between users');
    } finally {
      setSearching(false);
    }
  };

  // Filter messages by search term
  const displayedMessages = useMemo(() => {
    if (!chatFilterQuery.trim()) return messages;
    const term = chatFilterQuery.toLowerCase().trim();
    return messages.filter((m) =>
      m.content?.toLowerCase().includes(term) ||
      m.sender?.fullName?.toLowerCase().includes(term) ||
      m.attachmentUrl?.toLowerCase().includes(term) ||
      (m.isDeleted && 'deleted message'.includes(term))
    );
  }, [messages, chatFilterQuery]);

  const deletedCount = useMemo(() => {
    return messages.filter((m) => m.isDeleted || (m.deletedForUsers && m.deletedForUsers.length > 0)).length;
  }, [messages]);

  if (authLoading || (!isAdmin || isSuperAdmin)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-slate-800 p-5 sm:p-7 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/25 text-xs font-bold text-brand-300">
              <MessagesSquare className="w-3.5 h-3.5" />
              <span>Confidential Admin Intelligence</span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-2">
              User Direct Chat Audit
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              Inspect and monitor two-way direct message communications between any two workspace members.
            </p>
          </div>

          <div className="shrink-0">
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-md">
              <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="stealth-mode-badge-title font-black text-[11px] leading-tight text-[#021024] dark:text-white">
                  Stealth Inspection Mode
                </p>
                <p className="stealth-mode-badge-sub text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  100% invisible to participants
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Discreet Silent Inspection Banner */}
        <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex items-center gap-2.5 text-xs text-slate-400">
          <ShieldAlert className="w-4 h-4 text-brand-400 shrink-0" />
          <span>
            <strong>Zero Participant Awareness:</strong> Viewing direct chats here emits no Socket events, triggers no notifications, and leaves message seen/read receipts untouched.
          </span>
        </div>
      </div>

      {/* 2 Search Boxes Controller Card */}
      <Card className="p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[#021024] dark:text-white uppercase tracking-wider flex items-center gap-2">
            <Search className="w-4 h-4 text-brand-500" />
            Select Two Workspace Users to Inspect Chat
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose User 1 and User 2 from the search boxes below to review their full direct conversation thread.
          </p>
        </div>

        <form onSubmit={handleSearchAuditChat} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
            {/* Box 1: User 1 */}
            <div className="md:col-span-5 relative" ref={user1Ref}>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span>User 1 (First Member) *</span>
                {selectedUser1 && (
                  <span className="text-[10px] font-mono text-brand-600 dark:text-brand-400 font-semibold">
                    {selectedUser1.userCode || 'Selected'}
                  </span>
                )}
              </label>

              {selectedUser1 ? (
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-brand-500/40 bg-brand-50/70 dark:bg-brand-950/30">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedUser1.avatarUrl ? (
                      <img
                        src={selectedUser1.avatarUrl}
                        alt={selectedUser1.fullName}
                        className="w-9 h-9 rounded-xl object-cover shrink-0 border border-brand-500/30"
                      />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-xl bg-brand-600 avatar-badge text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs"
                        style={{ color: '#FFFFFF' }}
                      >
                        <span className="text-white avatar-badge font-black" style={{ color: '#FFFFFF' }}>
                          {getInitials(selectedUser1.fullName)}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#021024] dark:text-white truncate">
                        {selectedUser1.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {selectedUser1.department || selectedUser1.jobTitle || ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUser1(null);
                      setUser1Query('');
                    }}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                    title="Change user"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={user1Query}
                      onChange={(e) => {
                        setUser1Query(e.target.value);
                        setUser1DropdownOpen(true);
                      }}
                      onFocus={() => setUser1DropdownOpen(true)}
                      placeholder={loadingUsers ? 'Loading members...' : 'Search User 1 by name or code...'}
                      className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#021024] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                    />
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {user1DropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-30 p-1 divide-y divide-slate-100 dark:divide-slate-800">
                      {user1Suggestions.length === 0 ? (
                        <p className="p-3 text-xs text-slate-400 text-center">No matching members found</p>
                      ) : (
                        user1Suggestions.map((u) => (
                          <div
                            key={u.id}
                            onClick={() => {
                              setSelectedUser1(u);
                              setUser1Query('');
                              setUser1DropdownOpen(false);
                            }}
                            className="p-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition"
                          >
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={u.fullName} className="w-7 h-7 rounded-lg object-cover" />
                            ) : (
                              <div
                                className="w-7 h-7 rounded-lg bg-brand-600 avatar-badge text-white font-bold text-[10px] flex items-center justify-center"
                                style={{ color: '#FFFFFF' }}
                              >
                                <span className="text-white avatar-badge font-bold" style={{ color: '#FFFFFF' }}>
                                  {getInitials(u.fullName)}
                                </span>
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#021024] dark:text-white truncate">
                                {u.fullName}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {u.department || u.jobTitle || ''}
                              </p>
                            </div>
                            {u.userCode && (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {u.userCode}
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Middle: Swap Button */}
            <div className="md:col-span-1 flex justify-center py-1 md:py-0 md:pt-6">
              <button
                type="button"
                onClick={handleSwapUsers}
                disabled={!selectedUser1 && !selectedUser2}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-brand-500 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 transition shadow-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Swap User 1 and User 2"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            {/* Box 2: User 2 */}
            <div className="md:col-span-5 relative" ref={user2Ref}>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span>User 2 (Second Member) *</span>
                {selectedUser2 && (
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    {selectedUser2.userCode || 'Selected'}
                  </span>
                )}
              </label>

              {selectedUser2 ? (
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedUser2.avatarUrl ? (
                      <img
                        src={selectedUser2.avatarUrl}
                        alt={selectedUser2.fullName}
                        className="w-9 h-9 rounded-xl object-cover shrink-0 border border-emerald-500/30"
                      />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-xl bg-emerald-600 avatar-badge text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs"
                        style={{ color: '#FFFFFF' }}
                      >
                        <span className="text-white avatar-badge font-black" style={{ color: '#FFFFFF' }}>
                          {getInitials(selectedUser2.fullName)}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#021024] dark:text-white truncate">
                        {selectedUser2.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {selectedUser2.department || selectedUser2.jobTitle || ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUser2(null);
                      setUser2Query('');
                    }}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                    title="Change user"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={user2Query}
                      onChange={(e) => {
                        setUser2Query(e.target.value);
                        setUser2DropdownOpen(true);
                      }}
                      onFocus={() => setUser2DropdownOpen(true)}
                      placeholder={loadingUsers ? 'Loading members...' : 'Search User 2 by name or code...'}
                      className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#021024] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {user2DropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-30 p-1 divide-y divide-slate-100 dark:divide-slate-800">
                      {user2Suggestions.length === 0 ? (
                        <p className="p-3 text-xs text-slate-400 text-center">No matching members found</p>
                      ) : (
                        user2Suggestions.map((u) => (
                          <div
                            key={u.id}
                            onClick={() => {
                              setSelectedUser2(u);
                              setUser2Query('');
                              setUser2DropdownOpen(false);
                            }}
                            className="p-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer transition"
                          >
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={u.fullName} className="w-7 h-7 rounded-lg object-cover" />
                            ) : (
                              <div
                                className="w-7 h-7 rounded-lg bg-emerald-600 avatar-badge text-white font-bold text-[10px] flex items-center justify-center"
                                style={{ color: '#FFFFFF' }}
                              >
                                <span className="text-white avatar-badge font-bold" style={{ color: '#FFFFFF' }}>
                                  {getInitials(u.fullName)}
                                </span>
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#021024] dark:text-white truncate">
                                {u.fullName}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {u.department || u.jobTitle || ''}
                              </p>
                            </div>
                            {u.userCode && (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {u.userCode}
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {selectedUser1 && selectedUser2 ? (
                <span className="text-slate-700 dark:text-slate-300">
                  Ready to inspect communications between <strong className="text-brand-600 dark:text-brand-400">{selectedUser1.fullName}</strong> and <strong className="text-emerald-600 dark:text-emerald-400">{selectedUser2.fullName}</strong>.
                </span>
              ) : (
                <span>Please select both team members above.</span>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={!selectedUser1 || !selectedUser2 || searching}
              isLoading={searching}
              icon={<Search className="w-4 h-4" />}
              className="w-full sm:w-auto px-6 font-bold"
            >
              Search Chat History
            </Button>
          </div>
        </form>
      </Card>

      {/* Main Results / Chat Viewer Area */}
      {!hasSearched ? (
        <Card className="text-center py-16 px-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto mb-4">
            <MessagesSquare className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-[#021024] dark:text-white">
            Direct Chat Audit Standby
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
            Select User 1 and User 2 in the two search boxes above, then click <strong>&quot;Search Chat History&quot;</strong> to inspect all direct message communications exchanged between them.
          </p>
        </Card>
      ) : searching ? (
        <Card className="text-center py-16 px-4 space-y-3">
          <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-[#021024] dark:text-white">Retrieving conversation records...</p>
          <p className="text-xs text-slate-500">Decrypting and loading chronological message history</p>
        </Card>
      ) : !conversation || messages.length === 0 ? (
        <Card className="text-center py-14 px-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-500 flex items-center justify-center mx-auto mb-3">
            <MessageSquare className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#021024] dark:text-white">
            No Chat History Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
            There is currently no direct message thread between{' '}
            <strong className="text-slate-800 dark:text-slate-200">{searchedUser1?.fullName}</strong> and{' '}
            <strong className="text-slate-800 dark:text-slate-200">{searchedUser2?.fullName}</strong>.
            They have not exchanged direct messages in this workspace.
          </p>
        </Card>
      ) : (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Authentic WhatsApp Chat Window */}
          <div className="rounded-2xl border border-[#d1d7db] dark:border-[#222e35] bg-white dark:bg-[#111b21] shadow-md overflow-hidden flex flex-col">
            
            {/* WhatsApp Top Header Bar */}
            <div className="px-4 py-3 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#d1d7db] dark:border-[#222e35] flex flex-wrap items-center justify-between gap-3 select-none">
              <div className="flex items-center gap-3">
                {/* Overlapping WhatsApp Avatars */}
                <div className="flex items-center -space-x-3 shrink-0">
                  {searchedUser1?.avatarUrl ? (
                    <img
                      src={searchedUser1.avatarUrl}
                      alt={searchedUser1.fullName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-white dark:ring-[#202c33] shadow-xs"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-full bg-brand-600 avatar-badge text-white font-black text-xs flex items-center justify-center ring-2 ring-white dark:ring-[#202c33] shadow-xs"
                      style={{ color: '#FFFFFF' }}
                    >
                      <span className="text-white avatar-badge font-black" style={{ color: '#FFFFFF' }}>
                        {getInitials(searchedUser1?.fullName || 'U1')}
                      </span>
                    </div>
                  )}
                  {searchedUser2?.avatarUrl ? (
                    <img
                      src={searchedUser2.avatarUrl}
                      alt={searchedUser2.fullName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-white dark:ring-[#202c33] shadow-xs"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-full bg-emerald-600 avatar-badge text-white font-black text-xs flex items-center justify-center ring-2 ring-white dark:ring-[#202c33] shadow-xs"
                      style={{ color: '#FFFFFF' }}
                    >
                      <span className="text-white avatar-badge font-black" style={{ color: '#FFFFFF' }}>
                        {getInitials(searchedUser2?.fullName || 'U2')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Names and status */}
                <div>
                  <h3 className="text-sm font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5 leading-snug">
                    <span>{searchedUser1?.fullName}</span>
                    <span className="text-[#8696a0] font-normal">&amp;</span>
                    <span>{searchedUser2?.fullName}</span>
                  </h3>
                  <p className="text-[11px] text-[#667781] dark:text-[#8696a0] flex items-center gap-1.5 flex-wrap">
                    <span>Direct WhatsApp Chat &bull; {messages.length} message{messages.length === 1 ? '' : 's'}</span>
                    {deletedCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold bg-rose-500/10 border border-rose-500/20 px-1.5 py-0.5 rounded text-[10px]">
                        <Trash2 className="w-2.5 h-2.5" /> {deletedCount} deleted message{deletedCount === 1 ? '' : 's'} preserved
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Header Right Actions */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Search filter in WhatsApp style */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8696a0] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={chatFilterQuery}
                    onChange={(e) => setChatFilterQuery(e.target.value)}
                    placeholder="Search in chat..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#e9edef] dark:border-[#2a3942] bg-white dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#00a884] w-40 sm:w-52"
                  />
                </div>

                {/* Security Audit Badge */}
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#008069] dark:text-[#00a884] bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-full">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>View Only &bull; Download Disabled</span>
                </span>
              </div>
            </div>

            {/* WhatsApp Chat Viewport with Doodle Wallpaper */}
            <div className="whatsapp-chat-viewport p-4 sm:p-6 min-h-[500px] max-h-[720px] overflow-y-auto space-y-2">
              {displayedMessages.length === 0 ? (
                <div className="min-h-[320px] flex flex-col items-center justify-center text-center p-6 select-none">
                  <div className="w-12 h-12 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-[#8696a0] mb-2">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-semibold text-[#54656f] dark:text-[#8696a0]">
                    No messages found
                  </p>
                  <p className="text-[11px] text-[#8696a0] mt-0.5">
                    {chatFilterQuery
                      ? `No messages matching "${chatFilterQuery}".`
                      : 'No chat history between these users.'}
                  </p>
                </div>
              ) : (
                displayedMessages.map((m, idx) => {
                  const isUser1 = m.senderId === searchedUser1?.id;
                  const senderUser = isUser1 ? searchedUser1 : searchedUser2;
                  const attachment = parseAttachment(m.attachmentUrl);
                  const isDeletedForEveryone = Boolean(m.isDeleted);
                  const isDeletedForMe = Boolean(m.deletedForUsers && m.deletedForUsers.length > 0);
                  const isLegacyDeleted = isDeletedForEveryone && (!m.content || m.content === 'This message was deleted') && !attachment;
                  const hasText = m.content && m.content.trim() && m.content !== 'Sent an attachment' && m.content !== 'This message was deleted';

                  // Date badge separator
                  const currentDateBadge = formatChatDateBadge(m.createdAt);
                  const prevDateBadge = idx > 0 ? formatChatDateBadge(displayedMessages[idx - 1].createdAt) : null;
                  const showDateBadge = idx === 0 || currentDateBadge !== prevDateBadge;

                  return (
                    <React.Fragment key={m.id}>
                      {/* WhatsApp Centered Date Pill */}
                      {showDateBadge && (
                        <div className="flex justify-center my-3 select-none">
                          <span className="px-3 py-1 rounded-lg text-[12px] font-medium bg-white/95 dark:bg-[#182229] text-[#54656f] dark:text-[#8696a0] shadow-[0_1px_0.5px_rgba(11,20,26,.13)] border border-black/[0.04] dark:border-white/[0.04] uppercase tracking-wide">
                            {currentDateBadge}
                          </span>
                        </div>
                      )}

                      {/* WhatsApp Message Bubble Row */}
                      <div
                        className={`flex mb-1.5 px-1 sm:px-4 ${
                          isUser1 ? 'justify-start' : 'justify-end'
                        }`}
                      >
                        <div
                          className={`relative max-w-[85%] sm:max-w-[70%] md:max-w-[55%] rounded-lg shadow-[0_1px_0.5px_rgba(11,20,26,.13)] transition-all ${
                            isUser1
                              ? 'whatsapp-bubble-in bg-white dark:bg-[#202c33] rounded-tl-none border border-black/[0.04] dark:border-white/[0.04]'
                              : 'whatsapp-bubble-out bg-[#d9fdd3] dark:bg-[#005c4b] rounded-tr-none border border-emerald-600/[0.08] dark:border-emerald-400/[0.08]'
                          } ${
                            isDeletedForEveryone
                              ? 'border-rose-400/50 dark:border-rose-500/50 ring-1 ring-rose-500/30'
                              : isDeletedForMe
                              ? 'border-amber-400/50 dark:border-amber-500/50 ring-1 ring-amber-500/30'
                              : ''
                          } ${
                            attachment && attachment.type === 'image' && !hasText
                              ? 'p-1'
                              : 'p-2 px-3 pb-1.5'
                          }`}
                        >
                          {/* Authentic WhatsApp Bubble Corner Tail SVG */}
                          {isUser1 ? (
                            <svg
                              viewBox="0 0 8 13"
                              height="13"
                              width="8"
                              className="absolute -left-2 top-0 text-white dark:text-[#202c33] fill-current pointer-events-none"
                            >
                              <path opacity="0.13" d="M1.533 3.568L8 12.193V0H2.812C1.042 0 .474 1.765 1.533 3.568z" />
                              <path d="M1.533 2.568L8 11.193V0H2.812C1.042 0 .474 1.765 1.533 2.568z" />
                            </svg>
                          ) : (
                            <svg
                              viewBox="0 0 8 13"
                              height="13"
                              width="8"
                              className="absolute -right-2 top-0 text-[#d9fdd3] dark:text-[#005c4b] fill-current pointer-events-none"
                            >
                              <path opacity="0.13" d="M6.467 3.568L0 12.193V0h5.188c1.77 0 2.338 1.765 1.279 3.568z" />
                              <path d="M6.467 2.568L0 11.193V0h5.188c1.77 0 2.338 1.765 1.279 2.568z" />
                            </svg>
                          )}

                          {/* Sender Name header inside bubble */}
                          <div
                            className={`text-[12.5px] font-bold mb-1 flex items-center justify-between gap-3 select-none ${
                              isUser1
                                ? 'text-[#1f7a8c] dark:text-[#53bdeb]'
                                : 'text-[#008069] dark:text-[#00a884]'
                            } ${attachment && attachment.type === 'image' && !hasText ? 'px-2 pt-1' : ''}`}
                          >
                            <span className="truncate">{senderUser?.fullName || m.sender?.fullName || (isUser1 ? 'User 1' : 'User 2')}</span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase shrink-0 ${
                                isUser1
                                  ? 'bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                                  : 'bg-emerald-600/15 dark:bg-emerald-400/20 text-emerald-800 dark:text-emerald-200'
                              }`}
                            >
                              {isUser1 ? 'User 1' : 'User 2'}
                            </span>
                          </div>

                          {/* Pinned Indicator inside bubble */}
                          {m.isPinned && (
                            <div className={`flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-300 font-semibold mb-1 select-none ${attachment && attachment.type === 'image' && !hasText ? 'px-2' : ''}`}>
                              <Pin className="w-3 h-3 fill-amber-500/30" />
                              <span>Pinned message</span>
                            </div>
                          )}

                          {/* WhatsApp Quoted Reply */}
                          {m.replyTo && (
                            <div
                              className={`mb-1.5 p-2 rounded-md border-l-4 text-xs select-none ${
                                isUser1
                                  ? 'bg-black/[0.04] dark:bg-black/25 border-[#1f7a8c] dark:border-[#53bdeb]'
                                  : 'bg-black/[0.04] dark:bg-black/25 border-[#008069] dark:border-[#00a884]'
                              } ${attachment && attachment.type === 'image' && !hasText ? 'mx-1' : ''}`}
                            >
                              <span
                                className={`font-bold block text-[11px] ${
                                  isUser1 ? 'text-[#1f7a8c] dark:text-[#53bdeb]' : 'text-[#008069] dark:text-[#00a884]'
                                }`}
                              >
                                {m.replyTo.sender?.fullName || 'User'}
                              </span>
                              <p className="truncate text-[11px] text-[#54656f] dark:text-[#aebac1] mt-0.5">
                                {m.replyTo.content || '[Attachment]'}
                              </p>
                            </div>
                          )}

                          {/* Audit Badge for Deleted for Everyone */}
                          {isDeletedForEveryone && (
                            <div className="flex items-center gap-1.5 px-2 py-1 mb-1.5 rounded-md bg-rose-500/10 dark:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px] font-semibold select-none">
                              <Trash2 className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                              <span>
                                Deleted for everyone {m.deletedAt ? `• ${formatWhatsAppTime(m.deletedAt)}` : ''}
                              </span>
                            </div>
                          )}

                          {/* Audit Badge for Deleted for Self */}
                          {isDeletedForMe && (
                            <div className="flex items-center gap-1.5 px-2 py-1 mb-1.5 rounded-md bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-semibold select-none">
                              <EyeOff className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                              <span>
                                Deleted by {m.deletedForUsers.map((d: any) => d.user?.fullName || 'User').join(', ')} (deleted for self)
                              </span>
                            </div>
                          )}

                          {/* Message Body (Content & Attachments) */}
                          {isLegacyDeleted ? (
                            <div className="flex items-center gap-1.5 py-1 text-xs italic text-[#8696a0] select-none">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>This message was deleted by user (original content not available)</span>
                            </div>
                          ) : (
                            <>
                              {/* Attachment (Image / Video / Audio / Doc) */}
                              {attachment && (
                                <div className="mb-0.5">
                                  {attachment.type === 'image' && (
                                    <div className="relative overflow-hidden rounded-md group">
                                      <img
                                        src={attachment.url}
                                        alt={attachment.name || 'Chat image'}
                                        className="w-full max-h-80 object-cover rounded-md select-none cursor-pointer transition hover:opacity-95"
                                        onContextMenu={(e) => e.preventDefault()}
                                        draggable={false}
                                        onClick={() =>
                                          setActiveImagePreview({
                                            url: attachment.url,
                                            name: attachment.name,
                                          })
                                        }
                                      />
                                      {/* If image only without caption, float time on image */}
                                      {!hasText && (
                                        <div className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-medium flex items-center gap-1 backdrop-blur-xs select-none pointer-events-none shadow-sm">
                                          <span>{formatWhatsAppTime(m.createdAt)}</span>
                                          {!isUser1 && (
                                            <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {attachment.type === 'video' && (
                                    <div className="max-w-xs sm:max-w-sm rounded-md overflow-hidden bg-black">
                                      <video
                                        src={attachment.url}
                                        controls
                                        controlsList="nodownload"
                                        onContextMenu={(e) => e.preventDefault()}
                                        className="w-full max-h-64 bg-black rounded-md"
                                      />
                                    </div>
                                  )}

                                  {attachment.type === 'audio' && (
                                    <div className="w-64 max-w-full space-y-1 py-1">
                                      <audio
                                        src={attachment.url}
                                        controls
                                        controlsList="nodownload"
                                        onContextMenu={(e) => e.preventDefault()}
                                        className="w-full h-8"
                                      />
                                      <div className="flex items-center justify-between text-[10px] text-[#8696a0] px-1">
                                        <span className="truncate max-w-[170px]">{attachment.name}</span>
                                        {attachment.size && <span>{formatFileSize(attachment.size)}</span>}
                                      </div>
                                    </div>
                                  )}

                                  {(attachment.type === 'pdf' || attachment.type === 'file') && (
                                    <div className="flex items-center gap-2.5 p-2 rounded-md bg-black/[0.04] dark:bg-black/20 max-w-xs">
                                      <div className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                                        {attachment.type === 'pdf' ? (
                                          <FileText className="w-4 h-4 text-rose-500" />
                                        ) : (
                                          <Paperclip className="w-4 h-4 text-indigo-500" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold truncate text-[#111b21] dark:text-[#e9edef]" title={attachment.name}>
                                          {attachment.name}
                                        </p>
                                        <p className="text-[10px] text-[#8696a0] mt-0.5">
                                          {attachment.size ? formatFileSize(attachment.size) : 'Attachment'} &bull; View only
                                        </p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Text Content */}
                              {hasText && (
                                <div className={attachment && attachment.type === 'image' ? 'px-1 pt-1.5' : ''}>
                                  <span className="text-[14.2px] leading-[19px] whitespace-pre-wrap break-words text-[#111b21] dark:text-[#e9edef]">
                                    {m.content}
                                  </span>
                                </div>
                              )}

                              {/* Timestamp and Double Checkmarks inside bubble (for messages with text or non-image) */}
                              {(!attachment || attachment.type !== 'image' || hasText) && (
                                <div className="flex items-center justify-end gap-1 text-[11px] text-[#667781] dark:text-[#8696a0] select-none float-right ml-3 mt-1 -mb-0.5">
                                  {m.isEdited && <span className="italic mr-0.5 text-[10px]">Edited</span>}
                                  <span>{formatWhatsAppTime(m.createdAt)}</span>
                                  {!isUser1 && (
                                    <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb] shrink-0" />
                                  )}
                                </div>
                              )}
                            </>
                          )}

                          {/* WhatsApp Floating Reactions */}
                          {m.reactions && m.reactions.length > 0 && (
                            <div
                              className={`absolute -bottom-2.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white dark:bg-[#202c33] border border-black/10 dark:border-white/10 shadow-sm text-xs select-none ${
                                isUser1 ? 'left-2' : 'right-2'
                              }`}
                            >
                              {m.reactions.map((r: any, rIdx: number) => (
                                <span key={rIdx} title={`Reacted by ${r.user?.fullName || 'User'}`}>{r.emoji}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* View-Only Image Preview Modal (Download strictly disabled) */}
      {activeImagePreview && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setActiveImagePreview(null)}
        >
          {/* Modal Top Bar */}
          <div
            className="w-full max-w-4xl flex items-center justify-between gap-4 mb-3 text-white px-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ImageIcon className="w-4 h-4 text-brand-400 shrink-0" />
              <span className="text-sm font-semibold truncate text-slate-200" title={activeImagePreview.name}>
                {activeImagePreview.name || 'Image Preview'}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Eye className="w-3 h-3" /> View Only &bull; Download Disabled
              </span>
            </div>

            <button
              onClick={() => setActiveImagePreview(null)}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
              title="Close Preview (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Image Container */}
          <div
            className="relative max-w-4xl max-h-[82vh] overflow-hidden rounded-2xl border border-white/10 bg-slate-950/80 shadow-2xl flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeImagePreview.url}
              alt={activeImagePreview.name || 'Chat image'}
              className="max-h-[82vh] max-w-full object-contain select-none pointer-events-auto"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
            />
          </div>

          <p className="mt-3 text-[11px] text-slate-400 select-none text-center">
            Click anywhere outside or press Close to exit. Image downloading is restricted in audit view.
          </p>
        </div>
      )}
    </div>
  );
}

