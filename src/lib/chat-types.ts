export type ChatUser = {
  id: string;
  displayName: string;
  avatarColor: string | null;
  avatarUrl: string | null;
};

export type ChatPollVote = {
  userId: string;
  user: ChatUser;
};

export type ChatPollOption = {
  id: string;
  label: string;
  votes: ChatPollVote[];
};

export type ChatPoll = {
  id: string;
  question: string;
  status: string;
  createdAt: string;
  createdBy: { displayName: string };
  options: ChatPollOption[];
};

export type ChatMessage = {
  id: string;
  senderId: string;
  type: string;
  body: string;
  createdAt: string;
  sender: ChatUser;
  reactions: { reaction: string }[];
};

export type ChatEntry =
  | { kind: "message"; id: string; createdAt: string; message: ChatMessage }
  | { kind: "poll"; id: string; createdAt: string; poll: ChatPoll };
