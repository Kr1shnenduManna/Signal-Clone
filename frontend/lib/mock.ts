import type {
  Conversation,
  Message,
  Participant,
  User,
} from "./types";

const MIN = 60_000;
const now = Date.now();

export const mockUsers: Record<string, User> = {
  alice: {
    id: 1,
    username: "alice",
    phone_number: "+15550101",
    display_name: "Alice Johnson",
    avatar_url: "https://api.dicebear.com/9.x/initials/svg?seed=Alice+Johnson",
    status_message: "Out living my best life",
    is_online: true,
    last_seen_at: new Date(now - 2 * MIN).toISOString(),
    created_at: new Date(now - 90 * 24 * 60 * MIN).toISOString(),
  },
  bob: {
    id: 2,
    username: "bob",
    phone_number: "+15550102",
    display_name: "Bob Chen",
    avatar_url: "https://api.dicebear.com/9.x/initials/svg?seed=Bob+Chen",
    status_message: null,
    is_online: true,
    last_seen_at: new Date(now - MIN).toISOString(),
    created_at: new Date(now - 90 * 24 * 60 * MIN).toISOString(),
  },
  carol: {
    id: 3,
    username: "carol",
    phone_number: "+15550103",
    display_name: "Carol Nguyen",
    avatar_url: "https://api.dicebear.com/9.x/initials/svg?seed=Carol+Nguyen",
    status_message: "Hike first, coffee after ☕",
    is_online: false,
    last_seen_at: new Date(now - 45 * MIN).toISOString(),
    created_at: new Date(now - 90 * 24 * 60 * MIN).toISOString(),
  },
  dave: {
    id: 4,
    username: "dave",
    phone_number: "+15550104",
    display_name: "Dave Patel",
    avatar_url: "https://api.dicebear.com/9.x/initials/svg?seed=Dave+Patel",
    status_message: null,
    is_online: false,
    last_seen_at: new Date(now - 3 * 60 * MIN).toISOString(),
    created_at: new Date(now - 90 * 24 * 60 * MIN).toISOString(),
  },
  erin: {
    id: 5,
    username: "erin",
    phone_number: "+15550105",
    display_name: "Erin Walsh",
    avatar_url: "https://api.dicebear.com/9.x/initials/svg?seed=Erin+Walsh",
    status_message: null,
    is_online: false,
    last_seen_at: new Date(now - 12 * 60 * MIN).toISOString(),
    created_at: new Date(now - 90 * 24 * 60 * MIN).toISOString(),
  },
};

export type MockMessage = Message & {
  status?: "sending" | "sent" | "delivered" | "read";
};

function msg(
  id: number,
  conversationId: number,
  senderId: number,
  content: string,
  minutesAgo: number,
  status?: MockMessage["status"],
): MockMessage {
  return {
    id,
    conversation_id: conversationId,
    sender_id: senderId,
    content,
    type: "text",
    reply_to_id: null,
    is_deleted: false,
    created_at: new Date(now - minutesAgo * MIN).toISOString(),
    sender: Object.values(mockUsers).find((u) => u.id === senderId),
    ...(status ? { status } : {}),
  };
}

function part(user: User, role: Participant["role"], lastRead?: number): Participant {
  return {
    id: user.id,
    user,
    role,
    joined_at: new Date(now - 60 * 24 * MIN).toISOString(),
    last_read_message_id: lastRead ?? null,
    is_muted: false,
  };
}

const bobConv: Conversation = {
  id: 10,
  type: "direct",
  name: null,
  avatar_url: null,
  created_by: 1,
  created_at: new Date(now - 60 * 24 * MIN).toISOString(),
  updated_at: new Date(now - 5 * MIN).toISOString(),
  participants: [
    part(mockUsers.alice, "admin", 20),
    part(mockUsers.bob, "member", 18),
  ],
  last_message: msg(20, 10, 2, "Can't wait to see them.", 5),
  unread_count: 2,
};

const carolConv: Conversation = {
  id: 11,
  type: "direct",
  name: null,
  avatar_url: null,
  created_by: 1,
  created_at: new Date(now - 60 * 24 * MIN).toISOString(),
  updated_at: new Date(now - 20 * MIN).toISOString(),
  participants: [
    part(mockUsers.alice, "admin", 14),
    part(mockUsers.carol, "member", 14),
  ],
  last_message: msg(26, 11, 3, "I'll make a big pot of it 😄", 28),
  unread_count: 2,
};

const daveConv: Conversation = {
  id: 12,
  type: "direct",
  name: null,
  avatar_url: null,
  created_by: 1,
  created_at: new Date(now - 40 * 24 * MIN).toISOString(),
  updated_at: new Date(now - 60 * 24 * MIN).toISOString(),
  participants: [part(mockUsers.alice, "admin"), part(mockUsers.dave, "member")],
  last_message: msg(30, 12, 4, "Sounds good, talk soon!", 60 * 24),
  unread_count: 0,
};

const groupConv: Conversation = {
  id: 13,
  type: "group",
  name: "Weekend Squad",
  avatar_url: null,
  created_by: 1,
  created_at: new Date(now - 30 * 24 * MIN).toISOString(),
  updated_at: new Date(now - 40 * MIN).toISOString(),
  participants: [
    part(mockUsers.alice, "admin", 40),
    part(mockUsers.bob, "member", 39),
    part(mockUsers.carol, "member", 38),
    part(mockUsers.dave, "member", 40),
    part(mockUsers.erin, "member", 40),
  ],
  last_message: msg(45, 13, 5, "Don't forget snacks 🍉", 39),
  unread_count: 3,
};

export const mockConversations: Conversation[] = [
  bobConv,
  carolConv,
  daveConv,
  groupConv,
];

export const mockMessagesByConversation: Record<number, MockMessage[]> = {
  10: [
    msg(11, 10, 1, "Hey Bob! You around this weekend?", 3000, "read"),
    msg(12, 10, 2, "Hey! Yeah I'm free Saturday.", 2950),
    msg(13, 10, 1, "Perfect, let's grab lunch.", 2900, "read"),
    msg(14, 10, 2, "Done. Same place as last time?", 2880),
    msg(15, 10, 1, "Yep, I'll book it.", 2800, "read"),
    msg(16, 10, 2, "Awesome. So how was your trip by the way?", 60),
    msg(17, 10, 1, "Amazing! I brought back tons of photos.", 55, "delivered"),
    msg(18, 10, 1, "We should grab lunch this week to look through them.", 54, "delivered"),
    msg(19, 10, 1, "I'll send you the best ones.", 53, "delivered"),
    msg(20, 10, 2, "Can't wait to see them.", 5),
  ],
  11: [
    msg(20, 11, 1, "Hey Carol, are you still coming to the hike?", 1500, "read"),
    msg(21, 11, 3, "Yes! Bringing Dave too.", 1440),
    msg(22, 11, 1, "Great — 8am sharp at the trailhead.", 1400, "read"),
    msg(23, 11, 3, "Got it. See you then!", 1350),
    msg(24, 11, 3, "The trail map is up, check the group chat", 30),
    msg(25, 11, 3, "Also, coffee at my place after?", 29),
    msg(26, 11, 3, "I'll make a big pot of it 😄", 28),
  ],
  12: [
    msg(29, 12, 4, "Hey, did you get the notes from yesterday?", 2000),
    msg(30, 12, 4, "Sounds good, talk soon!", 60 * 24),
  ],
  13: [
    msg(35, 13, 1, "Welcome to the weekend squad!", 5000, "read"),
    msg(36, 13, 2, "Who's free for a beach day on Sunday?", 4900),
    msg(37, 13, 3, "I'm in!", 4850),
    msg(38, 13, 3, "Is the whole crew coming?", 4849),
    msg(39, 13, 4, "Same — the weather looks great.", 4800),
    msg(40, 13, 5, "Count me in too.", 4700),
    msg(41, 13, 1, "Perfect, meeting at the pier at 10.", 4600, "delivered"),
    msg(42, 13, 2, "Bring sunscreen.", 4550),
    msg(43, 13, 4, "Just sent the playlist to the thread", 200),
    msg(44, 13, 5, "Loving the vibes, see you all Sunday!", 40),
    msg(45, 13, 5, "Don't forget snacks 🍉", 39),
  ],
};
