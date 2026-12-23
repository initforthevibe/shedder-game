import { CONTACT_EMAIL, LEGAL_UPDATED, type LegalDoc } from "./legal";

export const PRIVACY: LegalDoc = {
  title: "Privacy",
  updated: LEGAL_UPDATED,
  lede: "What shithead.eu keeps about you, why, who else sees it, and how to get it changed or deleted. Short version: we keep what a card game needs and nothing more.",
  sections: [
    {
      heading: "Who we are",
      paragraphs: [
        "shithead.eu is run by P.J.J. van Steen Holding B.V. (trading as Ryzo Revenue Operations), KVK 72279370, Wijnsilostraat 8, 1019 VM Amsterdam, the Netherlands. We are the controller of the data described here.",
        `Questions, access requests and deletion requests all go to ${CONTACT_EMAIL}.`,
      ],
    },
    {
      heading: "What we keep when you play online",
      paragraphs: [
        "Practice mode against the bots needs no account, and without an account it sends nothing about your game to our servers. If you are signed in, the practice setup reads your saved rulesets once to offer them and start on your preferred one, and a practice link that carries a published ruleset (/practice?ruleset=...) reads that one published ruleset once from our server, and we count how many practice and journey games you finish each day (see Play activity below). Online play sends more. When you have an account we keep:",
      ],
      items: [
        "Your email address, used to sign you in and to send you sign-in emails.",
        "Your password, if you set one. We never see it in plain text: it is stored as a hash by our sign-in provider, Supabase.",
        "A passkey, if you add one. We store only the public part that the sign-in provider needs to check it.",
        "Your player name (1 to 24 characters) and your chosen picture. If you do not give a name, we start you with the part of your email address before the @, cut to 24 characters. You can change it on the account page.",
        "Rooms you host or join, and who sat at which seat.",
        "Games: the settings, the shuffle seed, the full game state and the list of every move. This lets the server referee the game and resume it after a reload.",
        "Play activity: for each day and for practice and the journey, how many games you finished. Only the day, the mode and the count: not the cards, the rules, the result or the place.",
        "Results: your finishing place, league points and whether you were the shithead, with the time the game ended.",
        "Leagues you created or joined, your role in them, and whether you show each league on your profile (see Leagues and who can see them below).",
        "Join requests: when you ask to join a league that works by request, the league, the time, and whether the request is waiting, accepted, declined or withdrawn.",
        "Rulesets you saved under your account, with the names you gave them and which one you chose as your preferred ruleset, and the rulesets you published to the marketplace (a published copy has no link back to your saved one). A ruleset carries its special cards, its house rules and a starting Beginner or Expert level.",
        "Your picture, if you upload your own: see Pictures below.",
        "Who you follow and who follows you (see Following, blocking and reporting).",
        "Players you blocked, and reports you made or that were made about you (see Following, blocking and reporting).",
        "Your referral code and who invited you (see Invites and referral codes).",
        "League invitations you sent or received, with the date and whether they were accepted, declined or have expired.",
        "Your journey progress, if you play the solo journey while signed in: for each of the eleven levels, the best number of stars you earned, with the time of your first win and your last update (see Journey progress).",
        "How many Story Mode power-ups you have used (Joker Blockers, Extra Draws and Starting Jokers), with the time of your last update, if you play the journey while signed in, so a new phone shows the same ones (see Journey progress).",
        "Which story scenes of the journey you have already seen, if you play it while signed in: the name of each scene and the time you saw it, so that a new phone does not replay them (see Journey progress).",
        "The table skin you picked, if you changed it from the purple felt: only the skin's name and when you picked it. Only you see it; other players never get it.",
        "Votes you cast on marketplace rulesets, and reports you made on them.",
      ],
    },
    {
      heading: "Chat",
      paragraphs: [
        "Room chat (text and emotes) is relayed live to the players in the room. We check the sender and limit how fast you can send, and we mask a short list of slurs and refuse links, email addresses and phone numbers in chat. We do not store chat messages. The other players in the room can still see what you wrote while they are there, and a player could copy or screenshot it.",
        "Rail chat: people who watch one of a league's live games (members, and in a Public league whose admin allowed it, other signed-in players; see What other players can see) can chat and send emotes to each other on a separate rail chat. It is relayed live, not stored, and kept apart from the players' own room chat, so a watcher never receives what the players say at the table. The players at the table see the rail chat only if they switch on a Rail tab in their chat, which is off by default and a setting of that device. The same checks apply as for room chat, and blocking works the same way.",
        "One exception: when a player reports a chat message, the report holds a copy of that message's text (at most 500 characters) and the room it was sent in (also for a rail chat message, where the room is the one the game was played in), as the reporter supplied it, so that a moderator can read it. We cannot check it against the live chat, because the chat is not kept.",
      ],
    },
    {
      heading: "Invites and referral codes",
      paragraphs: [
        "Every invite link you share from the site carries a short random referral code that belongs to your account. The code is not made from your name, email or id. When someone opens your link without being signed in, we keep that code in a cookie on their device for 30 days. If they then create an account, we record that you invited them. The first invite wins, you cannot invite yourself, and it only counts for an account that is at most 48 hours old when it joins. The record is one row per invited player, and only we can read it: no other player sees who invited whom.",
        "Counting what your invites led to (for instance how many people you brought who finished setting up and played a game) is used for the invite achievement on your account page. The share buttons use your own phone or computer: the message goes through your own apps (WhatsApp, mail, text and so on). We do not read your contacts and we do not send invitations for you.",
      ],
    },
    {
      heading: "Following, blocking and reporting",
      items: [
        "Following is one-way and instant, and you can follow only players you have played with. Your list of people you follow and your list of followers are visible only to you. Another player can see how many you follow or how many follow you, not who.",
        "Blocking is private. If you block a player, you no longer see their chat and emotes, and they cannot follow you or invite you to a league. They are not told. Blocking does not remove anyone from a game or room you share. Your list of blocked players is visible only to you, and you can undo it on your account page.",
        "Reporting: you can report a player (their name, picture or behaviour) or a chat message, with a reason from a fixed list and an optional note of up to 280 characters. Reports are read only by our moderators, who can mark a report handled or dismiss it. Nothing happens automatically because of a report. A report is stored with who made it, who it is about, the reason, the note, the time and, for a chat message, the copied text and room (see Chat). We keep a report while it is needed to handle it and to deal with repeat problems, and it is deleted when the account of the reporter or the person reported is deleted.",
        "Leagues and who can see them: a league has one of three levels, set by its admin. Invite only: only people who are invited, or who have the join code, can join. By request: anyone with an account can ask to join and the admin accepts or declines; an invitation or the join code still works. Public: anyone with an account can join. At every level any signed-in player who opens the league's page sees its name and its member count, and the names and pictures of the members who show the league on their profile. At the Public level they also see the ruleset and the standings, and, once the admin has confirmed it, can watch the league's live games and chat there (see What other players can see). Public leagues are listed on the Browse page; the other two levels are not listed.",
        "Join requests: a request has no message. The league admin sees your player name, picture, the month you joined and how many games you have played, so they can decide. Nobody is notified of the answer; you see it on your Leagues page. A declined request means you can ask again after 14 days, and a waiting request closes by itself after 30 days or when you withdraw it. If you have blocked the admin, or they blocked you, your request is not shown to them.",
        "Leagues on your profile: the leagues you are in are listed on your profile by name and level only (no standings, role or member count), for the people who can open your profile: you, players you follow or who follow you, and players you have played with. You can hide any league from your profile on your account page or on the league's page. A league you hide is also left out of the member list that outsiders see; members of the league still see all members.",
        "League invitations: any member of a league can invite a player by name or by email address. If you invite by email address, we look the address up on our side only and the answer you get is the same whether or not an account exists. We do not send an email. A pending invitation expires after 30 days.",
      ],
    },
    {
      heading: "Play activity",
      paragraphs: [
        "When you are signed in and finish a practice or journey game, your browser tells our server so that we can add one to a count for that day and mode. We use these counts to see how much the game is played and to understand how active players are. Nothing about the game itself is sent. If you are not signed in, nothing is sent. The counts are kept only with your account and are deleted with it.",
      ],
    },
    {
      heading: "Journey progress",
      paragraphs: [
        "The solo journey, The Stolen Deck (eleven levels against bots), needs an account. The games themselves are played on your device; we save your best star for each level to your account so a new phone keeps it. It is kept only for your own account, nobody else can read it, and it is deleted with your account. Progress you made on this device before you signed up is added to your account the first time you sign in.",
        "The journey also tells a short story in a few scenes of pictures and text. To avoid showing you the same scene twice on another device, we keep the names of the scenes you have seen (for example \"prologue\"), only for your own account, and delete them with it. A scene you finish or skip adds one anonymous count to our analytics (the scene name, whether it was finished or skipped, and the line it was skipped on), with nothing that identifies you.",
        "Story Mode power-ups are earned by passing levels. We keep only how many of each kind you have used, only for your own account, and delete it with your account. The anonymous journey counts in our analytics (won, passed or lost) also include how many power-ups were used in that level, with nothing that identifies you.",
        "Your level, experience, badges, monthly titles and unlocked characters are worked out from your results and your journey progress when you open the page; they are not stored as separate records.",
      ],
    },
    {
      heading: "Pictures",
      paragraphs: [
        "You can pick a character as your picture, or upload your own. An uploaded picture is checked, re-saved as a small square image and held privately until a moderator approves it. Only then do other players see it; until then they see your character. The files are removed when you delete your account.",
      ],
    },
    {
      heading: "What other players can see",
      paragraphs: [
        "Pick a player name you are happy to have shown to strangers. Please do not use your real name if you would rather not.",
      ],
      items: [
        "Any signed-in player can see your player name and picture.",
        "Players in the same game or league can see your results and the league leaderboard. A public league, its name, its members and its standings can be browsed by any signed-in player. A league that is Invite only or By request shows signed-in players only its name, its member count and the members who show the league on their profile.",
        "Members of a league can watch the league's live games. A watcher sees the table as the players see it, and the names and pictures of the players at the table, but never anyone's hidden cards. A game can be watched only if every player at it is a member of that league. The host of a room can switch watching off before the game starts, and the lobby says whether watching is on. Players can see how many members are watching. Non-members cannot watch, except in a Public league whose admin has allowed it: there any signed-in player can watch, chat and send emotes (they see names, pictures and the live table, never hidden cards). A guest who is not a member of the league makes the table impossible to watch, so a table shows its players only if all of them are members. Chat and emotes from people who watch without being members are relayed live and not stored, and are limited more strictly than the chat of a member; an account has to be at least a day old to send them. If an admin switches a league from Public to a private level, people who were watching lose access. To count the watchers and limit how many can watch at once, we keep a short-lived record of which members are watching a game. It is shown to nobody, only as a number.",
        "A published ruleset has its own page that anyone with the link can open, signed in or not: it shows the ruleset's name, its cards and house rules, the votes it has and the player name of the player who published it. Nothing is added to what you stored when you published it.",
        "Nobody else sees your email address, your password or your saved rulesets.",
      ],
    },
    {
      heading: "Cookies and similar storage",
      paragraphs: [
        "We use only cookies that the service needs to work: your sign-in session, a short-lived cookie (about 10 minutes) that carries your email and player name between the steps of sign-up, and the referral cookie described above (30 days, only when you open an invite link signed out). These are strictly necessary, so there is no cookie banner.",
        "Your browser also remembers some settings on your own device, such as sound, whether the side panel is collapsed, hand sorting and which tips you have seen. These stay on your device and are never sent to us.",
        "We use no advertising cookies and no tracking pixels.",
      ],
    },
    {
      heading: "Analytics",
      paragraphs: [
        "We count how the site is used with PostHog, hosted in the EU. It runs without cookies and without storing anything in your browser. If you are not signed in, we do not identify you: events carry no name, email, room, league or player id. If you are signed in, your events are linked to your account through a random player id (the same internal code as your account, which is personal data because it points to you) and the month you signed up, so we can see how players use the site over time. That is all: never your name, email, chat or other players. The link lives only in the page while it is open, so nothing is stored on your device. Page addresses are cleaned of ids and tokens before they are sent. If your browser sends Do Not Track or Global Privacy Control, we do not link your events to your account. Our basis is our legitimate interest in improving the game, and you can object by emailing us: we then remove your analytics profile. The events are things like: sign-up started, game started, game finished (with the number of players, the ruleset and your finishing place) and, for one in three moves, how long a move took to show.",
        "We also read a limited view of our game database in PostHog. It holds ids, timestamps and game facts (for example when an account was created, which rooms and games exist, results and points). It holds no names, no emails, no chat and no game state. The player id in it is an internal code, which is still personal data because it points to your account.",
        "We do this to keep the game working and to see what to fix. Our basis is legitimate interest: it is light, and you can ask us to stop.",
      ],
    },
    {
      heading: "Who handles your data for us",
      paragraphs: ["We use these providers (processors) and give them only what they need:"],
      items: [
        "Supabase: database, sign-in and live updates. Data is in Ireland (AWS eu-west-1).",
        "Vercel: hosting. The server code that handles games runs in Dublin, Ireland. Vercel keeps short-lived request logs.",
        "PostHog (EU cloud): the analytics above.",
        "Resend: sends the sign-in and confirmation emails, from noreply@shithead.eu. It sees your email address and the email content.",
        "ImprovMX: forwards mail sent to our contact address to a Ryzo inbox, so it sees what you write to us.",
        "TransIP: domain name and DNS. It sees no player data.",
      ],
    },
    {
      heading: "The Shedder app",
      paragraphs: [
        "Shedder is the same service shown inside an iPhone app: the app opens shithead.eu, so everything on this page applies to it. The app is built to add no advertising, no advertising identifier and no tracking of its own, and it asks for no access to your contacts, location, camera or microphone. If you share an invite from the app, it uses the phone's own share sheet.",
        "Apple distributes the app. Apple handles your App Store account and purchases (there are none here) under its own privacy policy; we do not receive that data.",
      ],
    },
    {
      heading: "Abuse protection",
      paragraphs: [
        "To stop password guessing and spam, we count sign-in and email-link requests per internet address and per email address in the database. These counters are deleted automatically after about a day; they are not removed when you delete your account, they expire the same way. Like any web server, our hosting also sees your internet address and browser type when you visit.",
      ],
    },
    {
      heading: "Why we may use your data",
      paragraphs: ["We do not sell your data, we do not use it for advertising and we send no marketing email."],
      items: [
        "To give you an account and run your games (contract): sign-in, rooms, games, results, leagues.",
        "To keep the service safe and working (legitimate interest): abuse protection, fixing errors, anonymous usage counts.",
        "To meet legal duties, where one applies.",
      ],
    },
    {
      heading: "How long we keep it",
      items: [
        "Your account, rooms, games, results and leagues: for as long as you have an account.",
        "Abuse-protection counters: about a day.",
        "Emails you send to us: as long as needed to answer you and keep a reasonable record.",
        "Reports about a player or message: while needed to handle them, and removed with the account of either person involved.",
        "A pending league invitation: until it is answered or has expired (30 days).",
        "A join request: while it is waiting (it closes after 30 days or when you withdraw it) and, once answered, for as long as you or the league exist, so that the 14 day wait after a decline can be applied.",
        "Backups kept by our database provider can hold deleted data for a short time before they roll off.",
      ],
    },
    {
      heading: "Your rights",
      paragraphs: [
        "You can ask us for a copy of your data, to correct it, to delete it, to limit how we use it, to hand it over in a usable format, or to stop using it where we rely on legitimate interest. You can change your name, picture and password, and delete your account, yourself on the account page, in the website and in the app.",
        "Deleting your account removes your name, picture, email, saved rulesets, follows, blocks, reports, invitations, referral code, journey progress, seen story scenes, play activity counts, league memberships and seats. Games you played stay for the other players, and your results stay in their league tables, as \"Removed player\" with the default picture; nothing there points back to you. Rooms you host pass to another player or close, and leagues you run pass to the longest-standing member or close if you are the only member.",
        `For anything else, write to ${CONTACT_EMAIL}. We answer within 30 days. If you cannot sign in, we can still delete your account on request. We may ask you to write from the email address of the account so we know it is you.`,
        "If you think we handle your data wrongly, you can complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens, autoriteitpersoonsgegevens.nl). We would like the chance to fix it first.",
      ],
    },
    {
      heading: "Children",
      paragraphs: [
        `shithead.eu is not made for children under 16, and we do not knowingly collect data from them. If you think a child has made an account, write to ${CONTACT_EMAIL} and we will delete it.`,
      ],
    },
    {
      heading: "Where your data goes",
      paragraphs: [
        "Our database, hosting functions and analytics are in the EU. Some of our providers are companies based outside the EU. Where data could leave the European Economic Area, we rely on the safeguards the law allows, such as the EU's standard contractual clauses.",
      ],
    },
    {
      heading: "Changes to this policy",
      paragraphs: [
        "When we change this policy, we update the date at the top. If the change matters to you, we will say so on the site or by email.",
      ],
    },
  ],
};
