export type User = {
  id: number;
  username: string;
  phone_number: string | null;
  display_name: string;
  avatar_url: string | null;
  status_message: string | null;
  is_online: boolean;
  last_seen_at: string;
  created_at: string;
};

export type UserSearchResult = User & { is_contact: boolean };

export type Contact = {
  id: number;
  user: User;
  created_at: string;
};

export type ConversationType = "direct" | "group";

export type ParticipantRole = "admin" | "member";

export type Participant = {
  id: number;
  user: User;
  role: ParticipantRole;
  joined_at: string;
  last_read_message_id: number | null;
  is_muted: boolean;
};

export type MessageStatusValue = "sent" | "delivered" | "read";

export type Message = {
  id: number;
  conversation_id: number;
  sender_id: number;
  content: string;
  type: "text" | "image" | "file";
  reply_to_id: number | null;
  is_deleted: boolean;
  created_at: string;
  sender?: User;
  temp_id?: string;
};

export type MessageStatus = {
  id: number;
  message_id: number;
  user_id: number;
  status: MessageStatusValue;
  updated_at: string;
};

export type MessageStatusEvent = {
  id?: number;
  message_id: number;
  conversation_id: number;
  user_id: number;
  status: MessageStatusValue;
  updated_at: string;
};

export type Conversation = {
  id: number;
  type: ConversationType;
  name: string | null;
  avatar_url: string | null;
  created_by: number;
  created_at: string;
  updated_at: string;
  participants: Participant[];
  last_message: Message | null;
  unread_count: number;
};

export type MessagesPage = {
  messages: Message[];
  next_before: number | null;
  statuses?: MessageStatus[];
};

export type AuthResponse = {
  token: string;
  user: User;
};

export type WsOutbound =
  | {
      type: "message:new";
      payload: {
        temp_id: string;
        conversation_id: number;
        content: string;
        reply_to_id?: number | null;
      };
    }
  | {
      type: "typing:start" | "typing:stop";
      payload: { conversation_id: number };
    };

export type WsEnvelope =
  | {
      type: "message:new";
      payload: Message;
    }
  | {
      type: "message:status";
      payload: MessageStatusEvent;
    }
  | {
      type: "typing:start" | "typing:stop";
      payload: { conversation_id: number; user_id: number };
    }
  | {
      type: "presence:update";
      payload: { user_id: number; is_online: boolean; last_seen_at: string };
    }
  | {
      type: "conversation:new";
      payload: Conversation;
    }
  | {
      type: "conversation:removed";
      payload: { conversation_id: number };
    }
  | {
      type: "message:error";
      payload: { temp_id?: string | null; error: string };
    }
  | {
      type: "pong";
      payload?: unknown;
    };
