import { useEffect, useMemo, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { useMessages, useNow, useRoute } from "./utils/hooks.js";
import { liveState } from "./utils/trip.js";
import { conversations, otherUser } from "./utils/chat.js";
import { fetchUsers } from "./api/userApi.js";
import Navbar from "./components/Navbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import ComposePage from "./pages/ComposePage.jsx";
import MessagePage from "./pages/MessagePage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";

function Shell() {
  const { user } = useAuth();
  const { route, navigate } = useRoute();
  const { messages, offset, error, loaded, refresh } = useMessages(Boolean(user));
  const now = useNow();
  const serverNow = now + offset;
  // What the compose page starts with: the recipient, and the text typed in a chat.
  const [draft, setDraft] = useState(null);
  const [draftKey, setDraftKey] = useState(0);
  const startDraft = (value) => {
    setDraft(value);
    setDraftKey((k) => k + 1);
    navigate("compose");
  };
  // Names for chats that have no messages yet.
  const [users, setUsers] = useState([]);
  const userId = user?.id;
  useEffect(() => {
    if (userId == null) return;
    fetchUsers()
      .then((data) => setUsers(data.users))
      .catch(() => {});
  }, [userId, route.page]);

  const live = useMemo(
    () => messages.map((message) => ({ message, state: liveState(message, serverNow) })),
    [messages, serverNow]
  );

  // The text of an arrived message is only sent by the server after arrival,
  // so fetch again as soon as one arrives.
  // The same goes for the events a message picks up as it passes them.
  const needsUnlock = live.some(
    ({ message, state }) =>
      (state.arrived && message.body == null) || state.finds.some((f) => f.passed && !f.collected)
  );
  useEffect(() => {
    if (needsUnlock) refresh();
  }, [needsUnlock, refresh]);

  // A message opened by its link may be newer than the last refresh.
  const openId = route.page === "message" ? route.param : null;
  const openMissing = openId != null && loaded && !messages.some((m) => String(m.id) === openId);
  useEffect(() => {
    if (openMissing) refresh();
    // Only once per opened message; the regular refresh takes over afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, openMissing && loaded]);

  if (!user) return <LoginPage />;

  const open = (id) => navigate("message", String(id));
  const go = (page) => {
    if (page === "compose") return startDraft(null);
    navigate(page);
  };

  let page;
  if (route.page === "message") {
    const entry = live.find((l) => String(l.message.id) === route.param) || null;
    page = (
      <MessagePage
        entry={entry}
        loaded={loaded}
        onBack={() => (entry ? navigate("chat", String(otherUser(entry.message).id)) : navigate("home"))}
        onChanged={refresh}
        onReply={(message) => {
          startDraft({ recipientId: message.sender.id, replyTo: message.id });
        }}
      />
    );
  } else if (route.page === "compose") {
    page = (
      <ComposePage
        key={draftKey}
        draft={draft}
        onNeedTicket={() => navigate("profile")}
        onSent={async (message) => {
          setDraft(null);
          await refresh();
          open(message.id);
        }}
      />
    );
  } else if (route.page === "chat") {
    const chat = conversations(live).find((c) => String(c.user.id) === route.param) || null;
    const name = chat?.user.username ?? users.find((u) => String(u.id) === route.param)?.username ?? "";
    page = (
      <ChatPage
        chat={chat}
        name={name}
        onBack={() => navigate("home")}
        onOpen={open}
        onWrite={(body) => startDraft({ recipientId: Number(route.param), body })}
      />
    );
  } else if (route.page === "profile") {
    page = <ProfilePage />;
  } else {
    page = (
      <HomePage
        user={user}
        onProfile={() => navigate("profile")}
        live={live}
        loaded={loaded}
        error={error}
        onOpen={open}
        onOpenChat={(id) => navigate("chat", String(id))}
        onCompose={() => go("compose")}
      />
    );
  }

  return (
    <div className="phone">
      {page}
      {route.page !== "chat" && (
        <Navbar page={route.page === "message" ? "home" : route.page} onNavigate={go} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
