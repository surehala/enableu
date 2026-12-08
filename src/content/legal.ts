// DRAFT legal text, written in plain English for review by the owner and a
// lawyer before public launch. Not legal advice. "{appName}" is replaced with
// the name in src/config/brand.ts; "{operator}", "{contact}" and "{grievance}"
// come from src/config/operator.ts.

export type LegalSection = { id: string; heading: string; body: (string | string[])[] };

export const terms: LegalSection[] = [
  { id: "about", heading: "1. What {appName} is", body: [
    "{appName} is a free community in Bengaluru where people pass on assistive equipment they no longer need, such as walking aids, wheelchairs and daily-living aids, to people who need it.",
    "It is run by {operator} as a not-for-profit, volunteer effort. {appName} is not a shop, a medical service or a delivery service.",
    "By creating an account, or by agreeing to these terms through a coordinator, you agree to these Terms and Conditions and to our Privacy notice.",
  ]},
  { id: "who", heading: "2. Who can join", body: [
    "You must be 18 or older to create an account.",
    "Parents and caregivers can ask for equipment on behalf of a child or another person they care for. We only ask for the age range and practical needs, never a diagnosis.",
    "Please keep one account per person and keep your phone number or email up to date.",
    "If you cannot use the app, a coordinator can help by phone. With your consent they keep a short record of your name, how to reach you and your area, and arrange things for you.",
  ]},
  { id: "free", heading: "3. Always free", body: [
    "Everything on {appName} is given freely. Nobody may sell, rent, ask for a deposit, a fee, a tip or any other payment, or offer one.",
    "If anyone asks you for money, stop, do not pay, and report it to us. We remove listings and suspend accounts that ask for payment.",
  ]},
  { id: "giving", heading: "4. Giving equipment", body: [
    "Only list equipment that is yours to give away.",
    "Describe it honestly, including its condition, size, age and any defects or missing parts. Clean it before handing it over.",
    "Some equipment cannot be listed because it must be fitted or prescribed by a professional: hearing aids, orthoses and prostheses, and clinical or medical devices. We can suggest where to take these instead.",
    "Some categories, such as wheelchairs, seating and standing frames, need a check by a coordinator or a qualified person before they can be handed over.",
    "We review listings before they appear and may ask for changes, refuse or remove any listing.",
  ]},
  { id: "safety", heading: "5. Safety and suitability", body: [
    "{appName} connects people and equipment. We do not prescribe equipment, and a review on {appName} is a check of the information and condition only. It is not a medical or professional assessment.",
    "Before using equipment, especially for a child or for someone with changing needs, please ask a doctor, therapist or other qualified professional whether it is suitable.",
    "Check the equipment carefully at the handover and do not use it if it seems unsafe.",
    "Equipment is passed on as it is, directly from one person to another. To the extent the law allows, {appName} and its volunteers are not responsible for the condition, safety or suitability of any item, or for what happens at a handover.",
  ]},
  { id: "handover", heading: "6. Meeting for a handover", body: [
    "Your phone number is only shared with the other person when both of you agree. You can ask a coordinator to arrange things instead.",
    "Choose a place you are comfortable with: a public place, a partner centre, or a home. Take someone with you if you wish.",
    "Either person can cancel at any time before the handover. Please let the other person know.",
    "After the handover, both people are asked to confirm it. Our public numbers only count handovers that both sides have confirmed.",
  ]},
  { id: "conduct", heading: "7. Treating each other well", body: [
    "Be respectful and honest. Do not harass, discriminate against, threaten or mislead anyone.",
    "Use contact details only to arrange the handover. Do not share them, add people to groups or send them advertising.",
    "Do not post anything unlawful, offensive or unrelated to giving and receiving equipment.",
  ]},
  { id: "reports", heading: "8. Reports, suspension and leaving", body: [
    "Please report anything unsafe, dishonest or upsetting using the report button or by contacting a coordinator. A report pauses the handover while we look into it.",
    "We may pause, suspend or close accounts and remove content that breaks these terms or puts people at risk.",
    "You can stop using {appName} and ask us to delete your account at any time from your account page or by contacting us.",
  ]},
  { id: "changes", heading: "9. Changes to these terms", body: [
    "We may update these terms as {appName} grows. If a change is important, we will tell you and ask you to agree again before you continue.",
  ]},
  { id: "contact", heading: "10. Contact and complaints", body: [
    "{appName} is run from {city}. Contact: {contact}.",
    "For complaints about how your personal information is handled, see the Privacy notice.",
    "These terms are governed by the laws of India.",
  ]},
];

export const privacy: LegalSection[] = [
  { id: "summary", heading: "In short", body: [[
    "We collect as little as we can: a way to reach you, a nickname, your area and what you give or need.",
    "We never ask about your diagnosis or disability, and never ask for UDID, Aadhaar or other identity documents.",
    "We never sell your information, show advertising or use tracking cookies.",
    "Your phone number is only shared with another member when you both agree.",
    "You can see, correct or delete your information at any time.",
  ]]},
  { id: "who", heading: "1. Who is responsible", body: [
    "{appName} is run by {operator}, who decides how your personal information is used. This notice explains what we do with it, in line with India's Digital Personal Data Protection Act, 2023.",
  ]},
  { id: "collect", heading: "2. What we collect", body: [[
    "Sign-in: your mobile number or email address, and the one-time codes we send. A code shows you can use that number or email. It does not verify who you are.",
    "Profile: the name or nickname you choose, your area in Bengaluru, your preferred language and how you would like to take part.",
    "Listings and requests: what you give or need, its condition and size, an age range, and practical needs you choose to tell us. Photos you add, once photo upload is available, with location data removed.",
    "Handovers: who agreed to share contact details, the place type and date, and both confirmations.",
    "Your choices: when you agreed to the terms, and whether you want community updates. We keep this record to show what you agreed to.",
    "Coordinator-held records: for people helped by phone, the name, a phone number or another way to reach them, their area, their language and how they agreed.",
    "Technical: small cookies needed to keep you signed in and remember your language. No advertising or tracking cookies.",
  ]]},
  { id: "never", heading: "3. What we never ask for", body: [
    "We never ask for a diagnosis, medical records, disability certificates, UDID, Aadhaar, PAN or your exact address. Please do not include them in listings or messages.",
  ]},
  { id: "use", heading: "4. Why we use it", body: [[
    "To sign you in and keep your account secure.",
    "To show listings near you and suggest matches for requests.",
    "To arrange handovers and share contact details when both people agree.",
    "To send messages about your own listings, requests and handovers. These are part of the service.",
    "To send occasional community updates, only if you said yes. You can stop them at any time.",
    "To keep the community safe: reviewing listings, handling reports and keeping a record of important changes.",
    "To count real impact, such as items handed over. Public numbers never identify anyone.",
  ]]},
  { id: "share", heading: "5. Who can see what", body: [[
    "Anyone: the equipment, its condition, photos and the area. Never your name, number or address.",
    "The other person in a handover: your nickname, and your phone number only after you both agree.",
    "Coordinators: what they need to review listings, arrange handovers and handle reports. They are bound to keep it confidential.",
    "Service providers that run {appName} for us, such as database hosting, website hosting and the SMS or email service. They may only use it to provide that service.",
    "Authorities, only when the law requires it.",
  ]]},
  { id: "keep", heading: "6. How long we keep it", body: [[
    "Your account information: until you delete your account. We then delete or anonymise it, except what the law requires us to keep.",
    "Coordinator-held records: if the person withdraws consent, open listings and requests stop at once, and their name and contact details are erased after 90 days.",
    "The record of changes (audit log): kept for safety and accountability, without names or contact details.",
  ]]},
  { id: "rights", heading: "7. Your rights", body: [
    "Under India's Digital Personal Data Protection Act, 2023 you can:",
    [
      "ask what personal information we hold about you and how it is used,",
      "ask us to correct, complete or update it,",
      "ask us to erase it, and withdraw consent at any time,",
      "make a complaint to us and get a response,",
      "nominate someone to act for you if you are unable to.",
    ],
    "Withdrawing consent does not affect anything done before. If you are not satisfied with our response to a complaint, you can approach the Data Protection Board of India.",
  ]},
  { id: "children", heading: "8. Children", body: [
    "Children cannot create accounts. A parent or caregiver can ask for equipment for a child. We only ask for an age range and practical needs, never the child's name, photo or diagnosis.",
  ]},
  { id: "security", heading: "9. Keeping it safe", body: [
    "Information is sent over encrypted connections. Access is limited by strict rules, so members only see their own information and coordinators see only what they need. Important changes are recorded. No system is perfectly secure; if something goes wrong that affects you, we will tell you and the authorities as the law requires.",
  ]},
  { id: "contact", heading: "10. Contact and complaints", body: [
    "For questions, requests or complaints about your personal information, contact {grievance}. We will acknowledge your request and tell you when to expect a full answer.",
  ]},
];
