'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Ban,
  Loader2,
  LockKeyhole,
  LogOut,
  Megaphone,
  MessageCircle,
  Send,
  Settings2,
  Shield,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  type RealtimePostgresChangesPayload,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { getBrowserSupabaseClient } from '@/lib/browser-supabase';
import {
  MAX_CHAT_MESSAGE_LENGTH,
  REDACTED_CHAT_BODY,
  validateChatText,
} from '@/lib/chat-text';

type ChatRole = 'owner' | 'member';
type ChatStatus = 'active' | 'muted' | 'banned';

interface ChatMember {
  user_id: string;
  role: ChatRole;
  status: ChatStatus;
  muted_until: string | null;
  joined_at: string;
  updated_at: string;
}

interface ChatMessage {
  id: number;
  sender_id: string | null;
  sender_name: string;
  body: string;
  status: 'visible' | 'recalled' | 'removed';
  created_at: string;
  recalled_at: string | null;
  recalled_by: string | null;
}

interface ChatRoom {
  id: string;
  title: string;
  announcement: string;
  members_can_send: boolean;
  updated_at: string;
}

interface ProfileRow {
  id: string;
  display_name: string;
  avatar_path: string | null;
}

interface ChatClientProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

function formatMessageTime(value: string) {
  return new Date(value).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mergeMessage(list: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  const next = list.some((item) => item.id === incoming.id)
    ? list.map((item) => (item.id === incoming.id ? incoming : item))
    : [...list, incoming];
  return next.sort((a, b) => a.id - b.id);
}

function roleLabel(role: ChatRole) {
  if (role === 'owner') return '站主';
  return '成员';
}

export function ChatClient({ supabaseUrl, supabaseAnonKey }: ChatClientProps) {
  const configReady = Boolean(supabaseUrl && supabaseAnonKey);
  const supabase = useMemo(
    () =>
      configReady
        ? getBrowserSupabaseClient(supabaseUrl, supabaseAnonKey)
        : null,
    [configReady, supabaseAnonKey, supabaseUrl]
  );

  const [session, setSession] = useState<Session | null>(null);
  const [member, setMember] = useState<ChatMember | null>(null);
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileRow>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [publicLoaded, setPublicLoaded] = useState(false);
  const [ownerSessionChecked, setOwnerSessionChecked] = useState(false);
  const [siteOwner, setSiteOwner] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [authPanelOpen, setAuthPanelOpen] = useState(false);
  const [moderationOpen, setModerationOpen] = useState(false);
  const [roomTitle, setRoomTitle] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [membersCanSend, setMembersCanSend] = useState(true);
  const [muteMinutes, setMuteMinutes] = useState(60);
  const [clock, setClock] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const bootstrappedUserRef = useRef('');

  const loadChat = useCallback(
    async (client: SupabaseClient, activeUserId: string) => {
      const { data: memberData, error: memberError } = await client
        .from('chat_members')
        .select('user_id, role, status, muted_until, joined_at, updated_at');
      if (memberError) throw new Error(memberError.message);

      const memberRows = (memberData ?? []) as ChatMember[];
      const currentMember = memberRows.find((item) => item.user_id === activeUserId);
      if (!currentMember) throw new Error('聊天室成员记录不存在');

      setMember(currentMember);
      setMembers(memberRows);

      if (currentMember.status === 'banned') {
        return;
      }

      const { data: roomData, error: roomError } = await client
        .from('chat_room')
        .select('id, title, announcement, members_can_send, updated_at')
        .eq('id', 'main')
        .single();
      if (roomError) throw new Error(roomError.message);

      const messageResult = await client
        .from('chat_messages')
        .select(
          'id, sender_id, sender_name, body, status, created_at, recalled_at, recalled_by'
        )
        .order('created_at', { ascending: false })
        .limit(120);
      if (messageResult.error) throw new Error(messageResult.error.message);

      const profileIds = Array.from(
        new Set(memberRows.map((item) => item.user_id).filter((id) => id !== activeUserId))
      );
      const profileResult = profileIds.length
        ? await client
            .from('profiles')
            .select('id, display_name, avatar_path')
            .in('id', profileIds)
        : { data: [], error: null };
      if (profileResult.error) throw new Error(profileResult.error.message);

      const profileMap = Object.fromEntries(
        ((profileResult.data ?? []) as ProfileRow[]).map((profile) => [profile.id, profile])
      );
      setRoom(roomData as ChatRoom);
      setRoomTitle((roomData as ChatRoom).title);
      setAnnouncement((roomData as ChatRoom).announcement);
      setMembersCanSend((roomData as ChatRoom).members_can_send);
      setProfiles(profileMap);
      setMessages((((messageResult.data ?? []) as ChatMessage[]).slice().reverse()));
    },
    []
  );

  const loadPublicChat = useCallback(
    async (client: SupabaseClient) => {
      const [{ data: roomData, error: roomError }, messageResult] =
        await Promise.all([
          client
            .from('chat_room')
            .select('id, title, announcement, members_can_send, updated_at')
            .eq('id', 'main')
            .single(),
          client
            .from('chat_messages')
            .select('id, sender_name, body, status, created_at')
            .order('created_at', { ascending: false })
            .limit(120),
        ]);

      if (roomError) throw new Error(roomError.message);
      if (messageResult.error) throw new Error(messageResult.error.message);

      const publicMessages = (
        (messageResult.data ?? []) as Array<
          Omit<ChatMessage, 'sender_id' | 'recalled_at' | 'recalled_by'>
        >
      )
        .slice()
        .reverse()
        .map((message) => ({
          ...message,
          sender_id: null,
          recalled_at: null,
          recalled_by: null,
        }));

      setRoom(roomData as ChatRoom);
      setRoomTitle((roomData as ChatRoom).title);
      setAnnouncement((roomData as ChatRoom).announcement);
      setMembersCanSend((roomData as ChatRoom).members_can_send);
      setMessages(publicMessages);
    },
    []
  );

  const loadOwnerData = useCallback(async () => {
    const response = await fetch('/api/chat/owner', {
      cache: 'no-store',
    });
    if (response.status === 401) {
      setSiteOwner(false);
      return;
    }
    const payload = (await response.json()) as {
      success?: boolean;
      error?: string;
      data?: {
        members?: ChatMember[];
        profiles?: ProfileRow[];
      };
    };
    if (!response.ok || !payload.success) {
      throw new Error(payload.error ?? '站主成员数据加载失败');
    }
    setMembers(payload.data?.members ?? []);
    setProfiles(
      Object.fromEntries(
        (payload.data?.profiles ?? []).map((profile) => [profile.id, profile])
      )
    );
  }, []);

  const refreshOwnerSession = useCallback(async () => {
    const response = await fetch('/api/chat/owner-session', {
      cache: 'no-store',
    });
    const payload = (await response.json()) as {
      success?: boolean;
      data?: { authenticated?: boolean };
    };
    const authenticated = Boolean(response.ok && payload.data?.authenticated);
    setSiteOwner(authenticated);
    if (authenticated) {
      try {
        await loadOwnerData();
      } catch (nextError) {
        setError(
          nextError instanceof Error ? nextError.message : '站主数据加载失败'
        );
      }
    }
  }, [loadOwnerData]);

  const bootstrapSession = useCallback(
    async (nextSession: Session) => {
      if (!supabase) return;
      setConnecting(true);
      setError('');
      try {
        const response = await fetch('/api/chat/session', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${nextSession.access_token}`,
          },
        });
        const payload = (await response.json()) as {
          success?: boolean;
          error?: string;
          data?: { member?: ChatMember };
        };
        if (!response.ok || !payload.success || !payload.data?.member) {
          throw new Error(payload.error ?? '聊天室成员初始化失败');
        }
        setMember(payload.data.member);
        await loadChat(supabase, payload.data.member.user_id);
      } catch (nextError) {
        setMember(null);
        setError(nextError instanceof Error ? nextError.message : '聊天室加载失败');
      } finally {
        setConnecting(false);
        setLoading(false);
      }
    },
    [loadChat, supabase]
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    void loadPublicChat(supabase)
      .catch((nextError: unknown) => {
        setError(nextError instanceof Error ? nextError.message : '聊天记录加载失败');
      })
      .finally(() => setPublicLoaded(true));

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        bootstrappedUserRef.current = data.session.user.id;
        void bootstrapSession(data.session);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        bootstrappedUserRef.current = '';
        setMember(null);
        setMessages([]);
        setMembers([]);
        setRoom(null);
        void loadPublicChat(supabase)
          .catch(() => undefined)
          .finally(() => setPublicLoaded(true));
        setLoading(false);
        return;
      }
      if (bootstrappedUserRef.current !== nextSession.user.id) {
        bootstrappedUserRef.current = nextSession.user.id;
        void bootstrapSession(nextSession);
      }
    });

    return () => subscription.unsubscribe();
  }, [bootstrapSession, loadPublicChat, supabase]);

  useEffect(() => {
    let alive = true;
    const checkOwnerSession = () => {
      void refreshOwnerSession()
        .catch(() => undefined)
        .finally(() => {
          if (alive) setOwnerSessionChecked(true);
        });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkOwnerSession();
    };

    checkOwnerSession();
    window.addEventListener('focus', checkOwnerSession);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      alive = false;
      window.removeEventListener('focus', checkOwnerSession);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshOwnerSession]);

  useEffect(() => {
    if (!siteOwner) return undefined;
    const timer = window.setInterval(() => {
      void loadOwnerData().catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [loadOwnerData, siteOwner]);

  useEffect(() => {
    if (!supabase || !member || member.status === 'banned') return undefined;

    const participant = member;
    const refreshMemberChat = () => {
      void loadChat(supabase, participant.user_id).catch((nextError: unknown) => {
        setError(nextError instanceof Error ? nextError.message : '聊天室刷新失败');
      });
    };

    const channel = supabase
      .channel('site-chat-room-member')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        (payload: RealtimePostgresChangesPayload<ChatMessage>) => {
          if (payload.new && 'id' in payload.new) {
            setMessages((current) =>
              mergeMessage(current, payload.new as ChatMessage)
            );
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_members' },
        refreshMemberChat
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_room' },
        refreshMemberChat
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadChat, member, supabase]);

  useEffect(() => {
    if (!supabase || (member && member.status !== 'banned')) return undefined;

    const refreshPublicChat = () => {
      void loadPublicChat(supabase).catch(() => undefined);
    };
    refreshPublicChat();
    const timer = window.setInterval(refreshPublicChat, 5_000);
    return () => window.clearInterval(timer);
  }, [loadPublicChat, member, supabase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  useEffect(() => {
    const updateClock = () => setClock(Date.now());
    updateClock();
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setAuthMessage('');
    setError('');
    try {
      if (authMode === 'signup') {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: email.split('@')[0] },
          },
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setAuthMessage('注册成功，请先打开验证邮件完成邮箱验证，再回来登录。');
          setAuthMode('signin');
          return;
        }
      } else {
        const { error: signinError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signinError) throw signinError;
      }
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '登录失败');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSend = async () => {
    if (!supabase || sending) return;
    if (!siteOwner && (!member || !session || member.status === 'banned')) return;
    const body = text.trim();
    if (!body) return;
    const textError = validateChatText(body);
    if (textError) {
      setError(textError);
      return;
    }
    if (!siteOwner && !room?.members_can_send && member?.role === 'member') {
      setError('站主已开启全员禁言');
      return;
    }
    if (
      !siteOwner &&
      member?.status === 'muted' &&
      member.muted_until &&
      new Date(member.muted_until).getTime() > Date.now()
    ) {
      setError('你目前处于禁言状态');
      return;
    }

    setSending(true);
    setError('');
    try {
      if (siteOwner) {
        const response = await fetch('/api/chat/owner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', body }),
        });
        const payload = (await response.json()) as {
          success?: boolean;
          error?: string;
          data?: ChatMessage;
        };
        if (!response.ok || !payload.success || !payload.data) {
          throw new Error(payload.error ?? '发送失败');
        }
        setText('');
        setMessages((current) => mergeMessage(current, payload.data as ChatMessage));
        return;
      }

      const { data, error: sendError } = await supabase
        .from('chat_messages')
        .insert({ body })
        .select(
          'id, sender_id, sender_name, body, status, created_at, recalled_at, recalled_by'
        )
        .single();
      if (sendError) throw sendError;
      setText('');
      setMessages((current) => mergeMessage(current, data as ChatMessage));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const recallMessage = async (messageId: number) => {
    if (!supabase) return;
    const markRecalled = () => {
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? { ...message, body: REDACTED_CHAT_BODY, status: 'recalled' }
            : message
        )
      );
    };

    if (siteOwner) {
      const response = await fetch('/api/chat/owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'recall', messageId }),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
      };
      if (!response.ok || !payload.success) {
        setError(payload.error ?? '撤回失败');
      } else {
        markRecalled();
      }
      return;
    }

    if (!session?.access_token) {
      setError('登录状态已失效，请重新登录');
      return;
    }

    const response = await fetch('/api/chat/recall', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messageId }),
    });
    const payload = (await response.json()) as {
      success?: boolean;
      error?: string;
    };
    if (!response.ok || !payload.success) {
      setError(payload.error ?? '撤回失败');
      return;
    }
    markRecalled();
  };

  const runMemberAction = async (
    action: 'mute' | 'unmute' | 'remove' | 'restore',
    userId: string
  ) => {
    if (!supabase) return;
    setError('');

    if (siteOwner) {
      const payload =
        action === 'mute'
          ? { action, userId, minutes: muteMinutes }
          : { action, userId };
      const response = await fetch('/api/chat/owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
      };
      if (!response.ok || !result.success) {
        setError(result.error ?? '站主操作失败');
      }
      return;
    }

    let result;
    if (action === 'mute') {
      result = await supabase.rpc('chat_set_member_mute', {
        p_user_id: userId,
        p_minutes: muteMinutes,
      });
    } else if (action === 'unmute') {
      result = await supabase.rpc('chat_unmute_member', { p_user_id: userId });
    } else if (action === 'remove') {
      result = await supabase.rpc('chat_remove_member', { p_user_id: userId });
    } else {
      result = await supabase.rpc('chat_restore_member', { p_user_id: userId });
    }
    if (result.error) setError(result.error.message);
  };

  const saveRoom = async () => {
    if (!supabase) return;
    if (siteOwner) {
      const response = await fetch('/api/chat/owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateRoom',
          title: roomTitle,
          announcement,
          membersCanSend,
        }),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
      };
      if (!response.ok || !payload.success) {
        setError(payload.error ?? '群设置保存失败');
        return;
      }
      setRoom((current) =>
        current
          ? {
              ...current,
              title: roomTitle.trim(),
              announcement,
              members_can_send: membersCanSend,
              updated_at: new Date().toISOString(),
            }
          : current
      );
      setError('');
      return;
    }

    const { error: saveError } = await supabase.rpc('chat_update_room', {
      p_title: roomTitle,
      p_announcement: announcement,
      p_members_can_send: membersCanSend,
    });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setRoom((current) =>
      current
        ? {
            ...current,
            title: roomTitle.trim(),
            announcement,
            members_can_send: membersCanSend,
            updated_at: new Date().toISOString(),
          }
        : current
    );
    setError('');
  };

  if (!configReady) {
    return (
      <div className="glass-card neon-border mx-auto max-w-xl p-8 text-center">
        <LockKeyhole className="mx-auto mb-4 h-7 w-7 text-[var(--warn)]" />
        <h1 className="mb-2 text-xl font-bold">聊天室配置未完成</h1>
        <p className="font-mono text-sm text-muted-foreground">
          {'// '}COZE_SUPABASE_URL 或 COZE_SUPABASE_ANON_KEY 未设置
        </p>
      </div>
    );
  }

  if (loading || connecting || !publicLoaded || !ownerSessionChecked) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center gap-3 font-mono text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--primary)]" />
        CONNECTING TO CHAT...
      </div>
    );
  }

  const authForm = (
    <div className="p-5 md:p-6">
      <div className="mb-5 text-center">
        <MessageCircle className="mx-auto mb-3 h-8 w-8 text-[var(--primary)]" />
        <h2 className="text-xl font-bold">登录后参与聊天</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          游客可以查看消息，登录后才能发送和互动
        </p>
      </div>

      <form onSubmit={handleAuth} className="space-y-4">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="邮箱"
          className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-[var(--primary)]/50"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="密码"
          className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-[var(--primary)]/50"
        />
        {(error || authMessage) && (
          <p
            className={`text-xs leading-relaxed ${
              error ? 'text-[var(--danger)]' : 'text-[var(--primary)]'
            }`}
          >
            {error || authMessage}
          </p>
        )}
        <button
          type="submit"
          disabled={authBusy}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-4 py-2.5 font-mono text-sm text-[var(--primary)] disabled:opacity-50"
        >
          {authBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LockKeyhole className="h-4 w-4" />
          )}
          {authMode === 'signin' ? '登录并进入' : '注册账号'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setAuthMode((current) => (current === 'signin' ? 'signup' : 'signin'));
          setError('');
        }}
        className="mt-5 w-full text-center font-mono text-xs text-muted-foreground hover:text-[var(--primary)]"
      >
        {authMode === 'signin' ? '没有账号？注册' : '已有账号？返回登录'}
      </button>
    </div>
  );

  const participant =
    session && member && member.status !== 'banned' ? member : null;
  const canParticipate = siteOwner || participant !== null;
  const isGuest = !siteOwner && participant === null;
  const isBanned = member?.status === 'banned';
  const canModerate =
    siteOwner ||
    participant?.role === 'owner';
  const isOwner = siteOwner || participant?.role === 'owner';
  const currentMuted =
    !siteOwner &&
    participant?.status === 'muted' &&
    Boolean(
      participant.muted_until &&
        clock > 0 &&
        new Date(participant.muted_until).getTime() > clock
    );
  const allMutedForMember =
    !siteOwner && participant?.role === 'member' && !room?.members_can_send;
  const composerDisabled = currentMuted || allMutedForMember;
  const activeMembers = members.filter((item) => item.status !== 'banned');
  const asideOpen = participant !== null && moderationOpen;

  return (
    <div className="glass-card neon-border overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] p-4 md:p-5">
        <MessageCircle className="h-5 w-5 text-[var(--primary)]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-bold">{room?.title || 'Banana 聊天室'}</h1>
            {siteOwner && (
              <span className="rounded border border-[var(--warn)]/30 bg-[var(--warn)]/10 px-1.5 py-0.5 font-mono text-[9px] text-[var(--warn)]">
                站主
              </span>
            )}
          </div>
          <p className="font-mono text-[10px] text-muted-foreground">
            {siteOwner
              ? `站主认证已通过 · ${activeMembers.length} 名成员`
              : isGuest
              ? '游客浏览 · 仅文字聊天'
              : `${activeMembers.length} 名成员 · 仅文字聊天`}
            {room?.members_can_send === false ? ' · 全员禁言中' : ''}
          </p>
        </div>
        {canParticipate && (
          <button
            type="button"
            onClick={() => setModerationOpen((current) => !current)}
            className="inline-flex items-center gap-1.5 rounded border border-white/10 px-2.5 py-1.5 font-mono text-[10px] text-muted-foreground hover:text-[var(--primary)]"
          >
            <Users className="h-3.5 w-3.5" /> 成员
          </button>
        )}
        {isGuest && !isBanned && (
          <button
            type="button"
            onClick={() => setAuthPanelOpen(true)}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--primary)]/30 bg-[var(--primary)]/10 px-2.5 py-1.5 font-mono text-[10px] text-[var(--primary)]"
          >
            <LockKeyhole className="h-3.5 w-3.5" /> 登录
          </button>
        )}
        {canModerate && (
          <button
            type="button"
            onClick={() => setModerationOpen(true)}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--warn)]/30 px-2.5 py-1.5 font-mono text-[10px] text-[var(--warn)]"
          >
            <Shield className="h-3.5 w-3.5" /> 管理
          </button>
        )}
        {session && (
          <button
            type="button"
            onClick={() => void supabase?.auth.signOut()}
            className="rounded border border-white/10 p-2 text-muted-foreground hover:text-[var(--danger)]"
            aria-label="退出登录"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        )}
      </header>

      {isGuest && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--primary)]/15 bg-[var(--primary)]/[0.04] px-4 py-2.5 text-xs text-muted-foreground">
          <span>
            {isBanned
              ? '你已被移出聊天室，只能查看公开消息。'
              : '当前为游客模式，可以查看聊天信息，登录后才能参与。'}
          </span>
          {!isBanned ? (
            <button
              type="button"
              onClick={() => setAuthPanelOpen(true)}
              className="font-mono text-[10px] text-[var(--primary)] hover:underline"
            >
              登录 / 注册
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void supabase?.auth.signOut()}
              className="font-mono text-[10px] text-[var(--warn)] hover:underline"
            >
              退出账号
            </button>
          )}
        </div>
      )}

      {room?.announcement && (
        <div className="flex items-start gap-2 border-b border-[var(--warn)]/15 bg-[var(--warn)]/[0.04] px-4 py-2.5 text-xs text-[var(--warn)]">
          <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-pre-wrap">{room.announcement}</span>
        </div>
      )}
      {room?.members_can_send === false && (
        <div className="flex items-start gap-2 border-b border-[var(--danger)]/15 bg-[var(--danger)]/[0.04] px-4 py-2.5 text-xs text-[var(--danger)]">
          <VolumeX className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>全员禁言中，仅站主和管理员可以发送消息。</span>
        </div>
      )}

      <div
        className={`grid min-h-[65vh] ${
          asideOpen ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''
        }`}
      >
        <div className="flex min-h-[65vh] flex-col border-white/[0.06] lg:border-r">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-5">
            {messages.length === 0 ? (
              <div className="flex h-full min-h-[36vh] flex-col items-center justify-center text-center">
                <MessageCircle className="mb-3 h-8 w-8 text-[var(--primary)]/30" />
                <p className="font-mono text-xs text-muted-foreground">聊天室还没有消息</p>
              </div>
            ) : (
              messages.map((message) => {
                const own = Boolean(
                  siteOwner
                    ? message.sender_name === '站主'
                    : session && message.sender_id === session.user.id
                );
                const messageMember = members.find((item) => item.user_id === message.sender_id);
                const canRecall =
                  message.status === 'visible' &&
                  (isOwner ||
                    (own && Boolean(message.sender_id)));

                return (
                  <div key={message.id} className={`flex gap-2.5 ${own ? 'flex-row-reverse' : ''}`}>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--primary)]/20 bg-[var(--primary)]/10 font-mono text-xs text-[var(--primary)]">
                      {message.sender_name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className={`max-w-[80%] ${own ? 'items-end' : 'items-start'} flex flex-col`}>
                      <div className={`mb-1 flex items-center gap-2 text-[10px] font-mono text-muted-foreground ${own ? 'flex-row-reverse' : ''}`}>
                        <span>{message.sender_name}</span>
                        {messageMember?.role === 'owner' && (
                          <span className="rounded border border-[var(--warn)]/30 px-1 text-[var(--warn)]">站主</span>
                        )}
                        <span>{formatMessageTime(message.created_at)}</span>
                      </div>
                      {message.status === 'recalled' ? (
                        <div className="rounded-md border border-white/10 px-3 py-2 font-mono text-xs text-muted-foreground">
                          该消息已被撤回
                        </div>
                      ) : (
                        <div
                          className={`group relative whitespace-pre-wrap break-words rounded-md border px-3 py-2 text-sm leading-relaxed ${
                            own
                              ? 'border-[var(--primary)]/20 bg-[var(--primary)]/10 text-foreground'
                              : 'border-white/[0.07] bg-white/[0.03] text-foreground/90'
                          }`}
                        >
                          {message.body}
                          {canRecall && (
                            <button
                              type="button"
                              onClick={() => void recallMessage(message.id)}
                              className="absolute -top-2 right-1 hidden rounded border border-white/10 bg-[var(--background-deep)] px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground group-hover:block hover:text-[var(--danger)]"
                            >
                              撤回
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-white/[0.06] p-3 md:p-4">
            {!canParticipate ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/10 bg-black/20 px-3 py-2.5">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <LockKeyhole className="h-4 w-4 text-[var(--primary)]" />
                  {isBanned
                    ? '你已被移出聊天室，无法发送消息'
                    : '登录后可以发送消息、撤回消息并参与群聊'}
                </div>
                {!isBanned && (
                  <button
                    type="button"
                    onClick={() => setAuthPanelOpen(true)}
                    className="rounded border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 py-1.5 font-mono text-[10px] text-[var(--primary)]"
                  >
                    登录 / 注册
                  </button>
                )}
              </div>
            ) : (
              <>
                {error && (
                  <p className="mb-2 font-mono text-xs text-[var(--danger)]">{error}</p>
                )}
                {currentMuted && (
                  <p className="mb-2 font-mono text-xs text-[var(--warn)]">
                    禁言至{' '}
                    {new Date(participant?.muted_until ?? '').toLocaleString('zh-CN')}
                  </p>
                )}
                {allMutedForMember && (
                  <p className="mb-2 font-mono text-xs text-[var(--danger)]">
                    站主已开启全员禁言
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <textarea
                    value={text}
                    onChange={(event) => {
                      setText(event.target.value);
                      setError('');
                    }}
                    onKeyDown={handleComposerKeyDown}
                    disabled={composerDisabled}
                    rows={2}
                    maxLength={MAX_CHAT_MESSAGE_LENGTH}
                    placeholder={
                      currentMuted
                        ? '你目前处于禁言状态'
                        : allMutedForMember
                          ? '全员禁言中'
                          : '输入纯文字消息，Enter 发送，Shift+Enter 换行'
                    }
                    className="max-h-32 min-h-12 flex-1 resize-none rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-[var(--primary)]/50 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={sending || composerDisabled || !text.trim()}
                    onClick={() => void handleSend()}
                    className="inline-flex h-12 w-12 items-center justify-center rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)] disabled:opacity-40"
                    aria-label="发送消息"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-2 font-mono text-[9px] text-muted-foreground/50">
                  只允许纯文字，禁止文件、图片、视频、附件和网页链接
                </p>
              </>
            )}
          </div>
        </div>

        {moderationOpen && canParticipate ? (
          <aside className="border-t border-white/[0.06] bg-black/20 p-4 lg:border-t-0">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-mono text-xs text-[var(--primary)]">
                {canModerate ? '群成员管理' : '群成员'}
              </h2>
              <button
                type="button"
                onClick={() => setModerationOpen(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="关闭成员面板"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isOwner && (
              <div className="mb-5 space-y-2 rounded-md border border-[var(--warn)]/15 p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--warn)]">
                  <Settings2 className="h-3 w-3" /> 群设置
                </div>
                <input
                  value={roomTitle}
                  onChange={(event) => setRoomTitle(event.target.value)}
                  maxLength={80}
                  className="w-full rounded border border-white/10 bg-black/30 px-2 py-1.5 text-xs outline-none"
                  placeholder="群名称"
                />
                <textarea
                  value={announcement}
                  onChange={(event) => setAnnouncement(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  className="w-full resize-none rounded border border-white/10 bg-black/30 px-2 py-1.5 text-xs outline-none"
                  placeholder="群公告"
                />
                <button
                  type="button"
                  aria-pressed={!membersCanSend}
                  onClick={() => setMembersCanSend((current) => !current)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded border py-1.5 font-mono text-[10px] ${
                    membersCanSend
                      ? 'border-white/10 text-muted-foreground'
                      : 'border-[var(--danger)]/30 bg-[var(--danger)]/10 text-[var(--danger)]'
                  }`}
                >
                  <VolumeX className="h-3 w-3" />
                  {membersCanSend ? '开启全员禁言' : '解除全员禁言'}
                </button>
                <button
                  type="button"
                  onClick={() => void saveRoom()}
                  className="w-full rounded border border-[var(--warn)]/30 py-1.5 font-mono text-[10px] text-[var(--warn)]"
                >
                  保存群设置
                </button>
              </div>
            )}

            {canModerate && (
              <label className="mb-3 flex items-center justify-between gap-3 font-mono text-[10px] text-muted-foreground">
                禁言时长
                <select
                  value={muteMinutes}
                  onChange={(event) => setMuteMinutes(Number(event.target.value))}
                  className="rounded border border-white/10 bg-[var(--background-deep)] px-2 py-1 text-foreground outline-none"
                >
                  <option value={10}>10 分钟</option>
                  <option value={60}>1 小时</option>
                  <option value={1440}>1 天</option>
                  <option value={10080}>7 天</option>
                </select>
              </label>
            )}

            <div className="space-y-2">
              {members.map((item) => {
                const profile = profiles[item.user_id];
                const isSelf = item.user_id === participant?.user_id;
                const muteActive =
                  item.status === 'muted' &&
                  Boolean(
                    item.muted_until &&
                      clock > 0 &&
                      new Date(item.muted_until).getTime() > clock
                  );
                return (
                  <div key={item.user_id} className="rounded-md border border-white/[0.06] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs">
                          {isSelf ? '我' : profile?.display_name || '成员'}
                        </p>
                        <p className="font-mono text-[9px] text-muted-foreground">
                          {roleLabel(item.role)} ·{' '}
                          {item.status === 'banned'
                            ? '已移出'
                            : muteActive
                              ? '已禁言'
                              : '正常'}
                        </p>
                      </div>
                      {canModerate && !isSelf && item.role !== 'owner' && (
                        <div className="flex shrink-0 items-center gap-1">
                          {item.status === 'banned' ? (
                            <button
                              type="button"
                              onClick={() => void runMemberAction('restore', item.user_id)}
                              className="p-1 text-muted-foreground hover:text-[var(--primary)]"
                              title="恢复成员资格"
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <>
                              {muteActive ? (
                                <button
                                  type="button"
                                  onClick={() => void runMemberAction('unmute', item.user_id)}
                                  className="p-1 text-muted-foreground hover:text-[var(--primary)]"
                                  title="解除禁言"
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void runMemberAction('mute', item.user_id)}
                                  className="p-1 text-muted-foreground hover:text-[var(--warn)]"
                                  title={`禁言 ${muteMinutes} 分钟`}
                                >
                                  <VolumeX className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void runMemberAction('remove', item.user_id)}
                                className="p-1 text-muted-foreground hover:text-[var(--danger)]"
                                title="移出聊天室"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        ) : null}
      </div>

      {isGuest && authPanelOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="chat-login-heading"
        >
          <div className="glass-card neon-border w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
              <h2
                id="chat-login-heading"
                className="font-mono text-xs text-[var(--primary)]"
              >
                登录 / 注册
              </h2>
              <button
                type="button"
                onClick={() => setAuthPanelOpen(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="关闭登录面板"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {authForm}
          </div>
        </div>
      )}
    </div>
  );
}
