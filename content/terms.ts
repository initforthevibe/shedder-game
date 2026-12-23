import { CONTACT_EMAIL, LEGAL_UPDATED, type LegalDoc } from "./legal";

export const TERMS: LegalDoc = {
  title: "Terms",
  updated: LEGAL_UPDATED,
  lede: "The house rules for shithead.eu. Play nice, play fair, and don't be the shithead (the card kind is fine).",
  sections: [
    {
      heading: "What this is",
      paragraphs: [
        "shithead.eu is a free card game site for friends: the rules, a practice mode against bots, and online rooms, leagues and leaderboards. It is run by P.J.J. van Steen Holding B.V. (trading as Ryzo Revenue Operations), KVK 72279370, Wijnsilostraat 8, 1019 VM Amsterdam, the Netherlands. By using the site you agree to these terms. If you do not agree, please do not use it.",
        "How we handle your data is in the Privacy page. The Shedder app is the same service shown in an iPhone app, and these terms apply to it too. There is nothing to buy: the site and the app are free, and there are no payments, no subscriptions and no ads.",
      ],
    },
    {
      heading: "Your account",
      items: [
        "Give a real email address that you can read. Keep your password and sign-in links to yourself.",
        "Use a player name that is yours to use. No pretending to be another person, a brand or us.",
        "No slurs, hate, harassment or sexual content in player names, pictures or chat.",
        "One person, one account is the idea. Do not make new accounts to dodge a removal.",
        "You are responsible for what happens under your account.",
        "You must be at least 16 to make an account.",
      ],
    },
    {
      heading: "Fair play",
      items: [
        "Play the game as it is meant to be played. No cheating tools, scripts, bots posing as players, or exploiting bugs to win.",
        "No attacking, overloading or probing the site. Do not try to read other players' hidden cards or other people's data.",
        "If you find a bug or a security problem, tell us at the contact address. We would rather hear it from you.",
      ],
    },
    {
      heading: "Chat and conduct",
      paragraphs: [
        "Be kind to the people at your table. Trash talk about a lost game is part of the fun. Abuse, threats, spam and hate are not.",
        "We may remove a message, a name or a picture, remove you from a room or league, or suspend or close an account if you break these terms. Where we can, we will tell you why.",
      ],
    },
    {
      heading: "What is not allowed (content you put in)",
      paragraphs: ["Everything players add, such as names, pictures, chat messages, emotes, league and ruleset names and notes in reports, must follow these rules. There is no room for:"],
      items: [
        "Hate, slurs, harassment, bullying, threats or abuse aimed at a person or group.",
        "Sexual, pornographic or sexually suggestive content, and anything that involves minors in that way.",
        "Graphic violence, or content that promotes self-harm, drugs or illegal activity.",
        "Spam, advertising, links, other people's email addresses or phone numbers, or anything that is not yours to share.",
        "Pretending to be someone else, or using someone's picture without their permission.",
        "Anything that is illegal or that infringes someone else's rights.",
      ],
    },
    {
      heading: "Reporting, blocking and what we do about it",
      paragraphs: [
        "You are never stuck with someone. You can block a player (you stop seeing their chat, and they cannot follow or invite you) and you can report a player or a chat message from their profile, from the friends pages and from the table. Blocking is private: the other player is not told. A report goes to our moderators with the reason and note you give.",
        `We read reports and act on content that breaks these terms. We can remove or replace a name, picture or message, take a ruleset off the marketplace, remove someone from a room or league, and suspend or close the account of someone who breaks the rules, with or without warning when the content is serious. We also mask some slurs in chat automatically and refuse links, email addresses and phone numbers in chat. If you see something that needs attention right away, or you want to appeal a removal, write to ${CONTACT_EMAIL}.`,
      ],
    },
    {
      heading: "Leagues are for fun",
      paragraphs: [
        "Leagues, points and leaderboards are for bragging rights only. There are no prizes and no money. Do not use the site for gambling or to play for money.",
      ],
    },
    {
      heading: "Availability and no warranty",
      paragraphs: [
        "The site is free and offered as it is. It may be slow, change, break or go offline, and games in progress can be lost. We do not promise that it is always available or free of errors, and we do not promise to keep your results forever.",
      ],
    },
    {
      heading: "Our stuff and yours",
      paragraphs: [
        "The site, its code, design, characters, pictures, sounds and text belong to us or our licensors. You may use them to play, not to copy or resell them. The rules of the card game are not ours: anyone can play Shithead.",
        "What you put in, like your player name and chat messages, stays yours. You allow us to show it to the other players as the game needs.",
      ],
    },
    {
      heading: "Liability",
      paragraphs: [
        "We are not liable for losses from using the site, as far as Dutch law allows. This does not limit anything the law does not let us limit, such as liability for intent or gross negligence, or for death or personal injury.",
      ],
    },
    {
      heading: "Ending things",
      paragraphs: [
        `You can stop using the site or the app at any time and delete your account yourself on the account page (it works the same in the app), or ask us at ${CONTACT_EMAIL}. We can end or suspend access, or stop running the site, if we need to or if you break these terms.`,
      ],
    },
    {
      heading: "Changes",
      paragraphs: [
        "We may change these terms, for instance when the site changes. The date at the top shows the latest version. If you keep using the site after a change, you accept the new terms. If a change matters a lot, we will say so on the site.",
      ],
    },
    {
      heading: "Law and courts",
      paragraphs: [
        "Dutch law applies to these terms and to your use of the site. The courts of Amsterdam have exclusive jurisdiction, unless mandatory consumer law gives you the right to go to another court.",
      ],
    },
    {
      heading: "Apple and the app",
      paragraphs: [
        "These terms are between you and us, not between you and Apple. Apple is not responsible for the Shedder app or its content, and has no duty to provide support for it. Questions, complaints and claims about the app go to us at the contact address below.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [`Questions about these terms: ${CONTACT_EMAIL}.`],
    },
  ],
};
