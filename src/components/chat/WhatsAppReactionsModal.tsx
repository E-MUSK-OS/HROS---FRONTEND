'use client';

import React, { useState, useMemo } from 'react';
import { X, Smile, Trash2 } from 'lucide-react';
import { getInitials } from '@/lib/utils';

export interface ReactionUser {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  role?: string;
  department?: string;
  jobTitle?: string;
}

export interface MessageReactionItem {
  id: string;
  emoji: string;
  userId: string;
  user?: ReactionUser;
  createdAt?: string;
}

export interface WhatsAppReactionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  reactions: MessageReactionItem[];
  currentUserId?: string;
  onRemoveReaction: (emoji: string) => void;
}

export function WhatsAppReactionsModal({
  isOpen,
  onClose,
  reactions = [],
  currentUserId,
  onRemoveReaction,
}: WhatsAppReactionsModalProps) {
  const [selectedEmojiTab, setSelectedEmojiTab] = useState<string>('ALL');

  // Group reactions by emoji
  const groupedReactions = useMemo(() => {
    const map = new Map<string, MessageReactionItem[]>();
    for (const r of reactions) {
      const list = map.get(r.emoji) || [];
      list.push(r);
      map.set(r.emoji, list);
    }
    return Array.from(map.entries()).map(([emoji, items]) => ({
      emoji,
      count: items.length,
      items,
    }));
  }, [reactions]);

  // Filter items by current selected tab
  const activeItems = useMemo(() => {
    if (selectedEmojiTab === 'ALL') {
      return reactions;
    }
    return reactions.filter((r) => r.emoji === selectedEmojiTab);
  }, [reactions, selectedEmojiTab]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md sm:max-w-lg lg:max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smile className="w-4 h-4 text-brand-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Message Reactions
            </h3>
            <span className="text-xs text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
              {reactions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Emoji Tabs */}
        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none no-scrollbar [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-slate-50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={() => setSelectedEmojiTab('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer ${
              selectedEmojiTab === 'ALL'
                ? 'bg-brand-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <span>All</span>
            <span className="text-[10px] opacity-80">{reactions.length}</span>
          </button>

          {groupedReactions.map((g) => {
            const isSelected = selectedEmojiTab === g.emoji;
            return (
              <button
                key={g.emoji}
                type="button"
                onClick={() => setSelectedEmojiTab(g.emoji)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-sm leading-none">{g.emoji}</span>
                <span className="text-[10px] opacity-80">{g.count}</span>
              </button>
            );
          })}
        </div>

        {/* Reacting Users List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-1">
          {activeItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No reactions found in this tab.
            </div>
          ) : (
            activeItems.map((r) => {
              const isMe = r.userId === currentUserId;
              const userObj = r.user;
              const displayName = userObj?.fullName || (isMe ? 'You' : 'User');
              const subtitle =
                userObj?.jobTitle || userObj?.department || (userObj?.role ? userObj.role.toLowerCase() : '');

              return (
                <div
                  key={r.id || `${r.userId}-${r.emoji}`}
                  className={`p-2.5 rounded-xl flex items-center justify-between gap-3 transition ${
                    isMe
                      ? 'hover:bg-brand-500/10 dark:hover:bg-brand-950/20 cursor-pointer group'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                  onClick={() => {
                    if (isMe) {
                      onRemoveReaction(r.emoji);
                      onClose();
                    }
                  }}
                  title={isMe ? 'Click to remove your reaction' : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      {userObj?.avatarUrl ? (
                        <img
                          src={userObj.avatarUrl}
                          alt={displayName}
                          className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-brand-600 text-white font-bold text-xs flex items-center justify-center">
                          {getInitials(displayName)}
                        </div>
                      )}
                    </div>

                    {/* Name & Subtitle */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {displayName}
                        </span>
                        {isMe && (
                          <span className="text-[10px] font-semibold text-brand-500 bg-brand-500/10 px-1.5 py-0.5 rounded">
                            You
                          </span>
                        )}
                      </div>
                      {subtitle && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate capitalize">
                          {subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Reaction Emoji & Remove Hint */}
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-lg select-none">{r.emoji}</span>
                    {isMe && (
                      <span className="text-[10px] text-rose-500 opacity-0 group-hover:opacity-100 transition font-medium flex items-center gap-1">
                        <Trash2 className="w-3 h-3" /> Remove
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {reactions.some((r) => r.userId === currentUserId) && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500 text-center bg-slate-50/50 dark:bg-slate-950/20">
            Click on your reaction above to remove it
          </div>
        )}
      </div>
    </div>
  );
}

