import asyncio
from datetime import datetime, timedelta

from sqlalchemy import delete

from app.database import SessionLocal, init_db
from app.models.contact import Contact
from app.models.conversation import (
    Conversation,
    ConversationParticipant,
    ConversationType,
    ParticipantRole,
)
from app.models.message import (
    Message,
    MessageReaction,
    MessageStatus,
    MessageStatusValue,
    MessageType,
)
from app.models.user import Session, User


def avatar_url(name: str) -> str:
    return f"https://api.dicebear.com/9.x/initials/svg?seed={name.replace(' ', '+')}"


USER_SPECS = [
    ("alice", "Alice Johnson", "+15550101"),
    ("bob", "Bob Chen", "+15550102"),
    ("carol", "Carol Nguyen", "+15550103"),
    ("dave", "Dave Patel", "+15550104"),
    ("erin", "Erin Walsh", "+15550105"),
]

CONTACT_PAIRS = [
    ("alice", "bob"),
    ("alice", "carol"),
    ("alice", "dave"),
    ("alice", "erin"),
    ("bob", "alice"),
    ("bob", "carol"),
    ("bob", "dave"),
    ("carol", "alice"),
    ("carol", "bob"),
    ("carol", "dave"),
    ("dave", "alice"),
    ("dave", "carol"),
    ("dave", "erin"),
    ("erin", "alice"),
    ("erin", "dave"),
]

GROUP_MEMBERS = ["alice", "bob", "carol", "dave", "erin"]


def mins_ago(now: datetime, minutes: int) -> datetime:
    return now - timedelta(minutes=minutes)


async def run():
    await init_db()
    now = datetime.utcnow()

    async with SessionLocal() as db:
        for model in (
            MessageReaction,
            MessageStatus,
            ConversationParticipant,
            Message,
            Conversation,
            Contact,
            Session,
            User,
        ):
            await db.execute(delete(model))
        await db.commit()

        users: dict[str, User] = {}
        for username, display_name, phone in USER_SPECS:
            user = User(
                username=username,
                display_name=display_name,
                phone_number=phone,
                avatar_url=avatar_url(display_name),
            )
            db.add(user)
            users[username] = user
        await db.flush()

        users["alice"].is_online = True
        users["bob"].is_online = True

        for owner_name, contact_name in CONTACT_PAIRS:
            db.add(
                Contact(
                    owner_id=users[owner_name].id,
                    contact_user_id=users[contact_name].id,
                )
            )

        def make_conversation(ctype: ConversationType, creator: str, name: str | None):
            conv = Conversation(type=ctype, name=name, created_by=users[creator].id)
            db.add(conv)
            return conv

        def add_participant(conv, username: str, role: ParticipantRole):
            part = ConversationParticipant(
                conversation_id=conv.id,
                user_id=users[username].id,
                role=role,
            )
            db.add(part)
            return part

        def add_message(conv, sender: str, content: str, at: datetime) -> Message:
            msg = Message(
                conversation_id=conv.id,
                sender_id=users[sender].id,
                content=content,
                type=MessageType.text,
                created_at=at,
            )
            db.add(msg)
            return msg

        def set_status(msg: Message, username: str, status: MessageStatusValue):
            db.add(
                MessageStatus(
                    message_id=msg.id,
                    user_id=users[username].id,
                    status=status,
                    updated_at=msg.created_at + timedelta(seconds=2),
                )
            )

        def set_read_up_to(part, msg: Message):
            part.last_read_message_id = msg.id

        bob_conv = make_conversation(ConversationType.direct, "alice", None)
        carol_conv = make_conversation(ConversationType.direct, "alice", None)
        bob_carol_conv = make_conversation(ConversationType.direct, "bob", None)
        group_conv = make_conversation(ConversationType.group, "alice", "Weekend Squad")
        await db.flush()

        alice_in_bob = add_participant(bob_conv, "alice", ParticipantRole.admin)
        bob_in_bob = add_participant(bob_conv, "bob", ParticipantRole.member)
        alice_in_carol = add_participant(carol_conv, "alice", ParticipantRole.admin)
        carol_in_carol = add_participant(carol_conv, "carol", ParticipantRole.member)
        bob_in_bc = add_participant(bob_carol_conv, "bob", ParticipantRole.admin)
        carol_in_bc = add_participant(bob_carol_conv, "carol", ParticipantRole.member)
        group_parts: dict[str, ConversationParticipant] = {}
        for username in GROUP_MEMBERS:
            role = ParticipantRole.admin if username == "alice" else ParticipantRole.member
            group_parts[username] = add_participant(group_conv, username, role)
        await db.flush()

        bob_msgs = [
            ("alice", "Hey Bob! You around this weekend?", 3000),
            ("bob", "Hey! Yeah I'm free Saturday.", 2950),
            ("alice", "Perfect, let's grab lunch.", 2900),
            ("bob", "Done. Same place as last time?", 2880),
            ("alice", "Yep, I'll book it.", 2800),
            ("bob", "Awesome. So how was your trip by the way?", 60),
            ("alice", "Amazing! I brought back tons of photos.", 55),
            ("bob", "Can't wait to see them.", 5),
        ]
        bob_refs = {}
        for i, (sender, content, off) in enumerate(bob_msgs, start=1):
            bob_refs[i] = add_message(bob_conv, sender, content, mins_ago(now, off))

        carol_msgs = [
            ("alice", "Hey Carol, are you still coming to the hike?", 1500),
            ("carol", "Yes! Bringing Dave too.", 1440),
            ("alice", "Great — 8am sharp at the trailhead.", 1400),
            ("carol", "Got it. See you then!", 1350),
            ("carol", "The trail map is up, check the group chat", 30),
            ("carol", "Also, coffee at my place after?", 20),
        ]
        carol_refs = {}
        for i, (sender, content, off) in enumerate(carol_msgs, start=1):
            carol_refs[i] = add_message(carol_conv, sender, content, mins_ago(now, off))

        bc_msgs = [
            ("bob", "Did you see the new restaurant downtown?", 2500),
            ("carol", "No — what's it called?", 2460),
            ("bob", "La Casa, tapas.", 2440),
            ("carol", "Ooh, we should go Friday.", 2400),
        ]
        bc_refs = {}
        for i, (sender, content, off) in enumerate(bc_msgs, start=1):
            bc_refs[i] = add_message(bob_carol_conv, sender, content, mins_ago(now, off))

        group_msgs = [
            ("alice", "Welcome to the weekend squad!", 5000),
            ("bob", "Who's free for a beach day on Sunday?", 4900),
            ("carol", "I'm in!", 4850),
            ("dave", "Same — the weather looks great.", 4800),
            ("erin", "Count me in too.", 4700),
            ("alice", "Perfect, meeting at the pier at 10.", 4600),
            ("bob", "Bring sunscreen.", 4550),
            ("dave", "Just sent the playlist to the thread", 200),
            ("erin", "Loving the vibes, see you all Sunday!", 40),
        ]
        group_refs = {}
        for i, (sender, content, off) in enumerate(group_msgs, start=1):
            group_refs[i] = add_message(group_conv, sender, content, mins_ago(now, off))

        await db.flush()

        bob_conv.created_at = bob_refs[1].created_at
        bob_conv.updated_at = bob_refs[8].created_at
        carol_conv.created_at = carol_refs[1].created_at
        carol_conv.updated_at = carol_refs[6].created_at
        bob_carol_conv.created_at = bc_refs[1].created_at
        bob_carol_conv.updated_at = bc_refs[4].created_at
        group_conv.created_at = group_refs[1].created_at
        group_conv.updated_at = group_refs[9].created_at

        set_status(bob_refs[1], "bob", MessageStatusValue.read)
        set_status(bob_refs[3], "bob", MessageStatusValue.read)
        set_status(bob_refs[5], "bob", MessageStatusValue.read)
        set_status(bob_refs[7], "bob", MessageStatusValue.delivered)

        set_status(carol_refs[1], "carol", MessageStatusValue.read)
        set_status(carol_refs[3], "carol", MessageStatusValue.read)

        for msg_id in (1, 6):
            for recipient in ("bob", "carol", "dave", "erin"):
                set_status(group_refs[msg_id], recipient, MessageStatusValue.delivered)

        set_read_up_to(alice_in_bob, bob_refs[6])
        set_read_up_to(bob_in_bob, bob_refs[5])
        set_read_up_to(alice_in_carol, carol_refs[4])
        set_read_up_to(carol_in_carol, carol_refs[4])
        set_read_up_to(bob_in_bc, bc_refs[4])
        set_read_up_to(carol_in_bc, bc_refs[4])
        set_read_up_to(group_parts["alice"], group_refs[8])
        set_read_up_to(group_parts["bob"], group_refs[7])
        set_read_up_to(group_parts["carol"], group_refs[6])
        set_read_up_to(group_parts["dave"], group_refs[8])
        set_read_up_to(group_parts["erin"], group_refs[8])

        await db.commit()

    async with SessionLocal() as db:
        user_count = len((await db.execute(User.__table__.select())).fetchall())
        conv_count = len((await db.execute(Conversation.__table__.select())).fetchall())
        msg_count = len((await db.execute(Message.__table__.select())).fetchall())
        print(
            f"Seed complete: {user_count} users, {conv_count} conversations, "
            f"{msg_count} messages"
        )


if __name__ == "__main__":
    asyncio.run(run())