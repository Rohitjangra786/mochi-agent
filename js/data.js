/* All the words and numbers the page uses. Edit here to rename or re-skin. */
window.MOCHI = (function () {
  // shape ids must match the switch in jelly.js
  const SHAPE = {
    ball: 0, pencil: 1, star: 2, magnifier: 3, code: 4, chat: 5, chart: 6, doc: 7,
    book: 8, coin: 9, bulb: 10, clock: 11, heart: 12, pin: 13, shield: 14, cup: 15
  };

  // jelly colour per flavour (also used for the page theme in style.css)
  const FLAVOUR = {
    strawberry: '#ef1f52', orange: '#ff6a13', lemon: '#f5b800', lime: '#55ad12',
    mint: '#11b386', blueberry: '#3557ff', grape: '#9b3cf0', cola: '#b4471c'
  };

  const ROLES = [
    { id: 'writer',     name: 'Writer',      shape: 'pencil',    flavour: 'strawberry', does: 'turns your notes into a post people actually finish reading.', words: 'writer write writing copy copywriter blog post author editor poet journalist content caption' },
    { id: 'designer',   name: 'Designer',    shape: 'star',      flavour: 'grape',      does: 'roughs out the logo, picks a palette and nudges every pixel into line.', words: 'designer design logo brand branding ui ux art graphic illustrator' },
    { id: 'researcher', name: 'Researcher',  shape: 'magnifier', flavour: 'blueberry',  does: 'reads the forty-page report so you only need the four lines that matter.', words: 'researcher research search find study investigate detective scientist' },
    { id: 'developer',  name: 'Developer',   shape: 'code',      flavour: 'mint',       does: 'ships the page, finds the bug and tells you in plain words what broke.', words: 'developer dev coder code programmer engineer software web app website' },
    { id: 'support',    name: 'Helpdesk',    shape: 'chat',      flavour: 'orange',     does: 'answers the easy messages and saves the tricky ones for you.', words: 'support helpdesk help customer service chat reply inbox receptionist' },
    { id: 'analyst',    name: 'Analyst',     shape: 'chart',     flavour: 'lime',       does: 'boils a messy spreadsheet down to one chart you can read at a glance.', words: 'analyst data analytics chart numbers spreadsheet excel statistics report' },
    { id: 'lawyer',     name: 'Lawyer',      shape: 'doc',      flavour: 'cola',       does: 'reads the small print and circles the two lines that could bite.', words: 'lawyer legal law contract attorney paralegal lease terms agreement' },
    { id: 'tutor',      name: 'Tutor',       shape: 'book',      flavour: 'lemon',      does: 'explains it again, a different way, until it finally clicks.', words: 'tutor teacher teach study homework school learn mentor professor math' },
    { id: 'bookkeeper', name: 'Bookkeeper',  shape: 'coin',      flavour: 'lemon',      does: 'sorts the receipts and shows exactly where the money went.', words: 'bookkeeper accountant accounting money finance tax taxes invoice budget cfo payroll' },
    { id: 'thinker',    name: 'Sparring partner', shape: 'bulb', flavour: 'orange',     does: 'pokes holes in your idea, then helps you patch them up.', words: 'thinker idea ideas brainstorm strategist strategy founder partner sparring creative' },
    { id: 'scheduler',  name: 'Scheduler',   shape: 'clock',     flavour: 'blueberry',  does: 'books the call, moves the call and reminds you about the call.', words: 'scheduler assistant calendar meeting secretary planner time organiser organizer' },
    { id: 'coach',      name: 'Coach',       shape: 'heart',     flavour: 'strawberry', does: 'sets the goal with you and checks in every week without nagging.', words: 'coach therapist health fitness trainer wellness friend motivator' },
    { id: 'scout',      name: 'Scout',       shape: 'pin',       flavour: 'mint',       does: 'finds new leads nearby, says hello first and follows up politely.', words: 'scout sales seller salesperson leads marketing marketer growth travel guide' },
    { id: 'guard',      name: 'Guard',       shape: 'shield',    flavour: 'blueberry',  does: 'watches the logins and keeps locked what should stay locked.', words: 'guard security safety protect it admin privacy' },
    { id: 'barista',    name: 'Barista',     shape: 'cup',       flavour: 'cola',       does: 'remembers how everyone takes their coffee and orders more beans in time.', words: 'barista cafe coffee chef cook food recipe kitchen baker' },
    { id: 'blob',       name: 'Just Mochi',  shape: 'ball',      flavour: 'grape',      does: 'sits on your desk, wobbles a little and waits for the next job.', words: 'mochi blob jelly ball nothing anything friend pet' }
  ];

  // a quick keyword lookup; unknown words fall back to a hash so every word gets a shape
  const LOOKUP = new Map();
  ROLES.forEach(r => r.words.split(' ').forEach(w => LOOKUP.has(w) || LOOKUP.set(w, r)));
  function roleFor(text) {
    const t = (text || '').trim().toLowerCase();
    if (!t) return null;
    for (const w of t.split(/[^a-z]+/)) {
      if (LOOKUP.has(w)) return LOOKUP.get(w);
      const stem = w.replace(/(ing|ers|er|s)$/, '');
      for (const [k, r] of LOOKUP) if (stem.length > 3 && k.startsWith(stem)) return r;
    }
    let h = 7;
    for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) % 9973;
    const pick = ROLES[h % (ROLES.length - 1)];
    const word = t.replace(/^(a|an|my|the)\s+/, '').slice(0, 22);
    return Object.assign({}, pick, { name: word.charAt(0).toUpperCase() + word.slice(1), custom: true });
  }

  const DAY = [
    { time: '8:10 am', role: 'researcher', ask: 'Why do tulips cost more this week?',
      title: 'It reads three supplier lists.', text: 'It compares this week to last, spots the one grower who raised prices twice, and finds a cheaper one nearby.', got: 'a short note and a better supplier.' },
    { time: '10:30 am', role: 'writer', ask: 'Write the Mother’s Day post.',
      title: 'It writes like you do.', text: 'It reads your last twenty posts first, so the new one sounds like the shop and not like a robot.', got: 'one post, two photo ideas, zero hashtags soup.' },
    { time: '1:15 pm', role: 'bookkeeper', ask: 'Who still owes us for the wedding?',
      title: 'It follows the money.', text: 'It matches the invoices to the bank, finds the one unpaid order and drafts a polite reminder for you to approve.', got: 'one name, one amount, one friendly email.' },
    { time: '5:40 pm', role: 'support', ask: 'Can you answer the DMs while I close?',
      title: 'It handles the easy ones.', text: 'Opening hours, delivery areas, “do you have sunflowers”: done. Anything unusual waits for you.', got: 'three messages to read instead of thirty.' }
  ];

  const CREW = ['designer', 'writer', 'developer', 'bookkeeper'];

  const WISHES = [
    { ask: 'The tulip invoice is $412. Pay it now?', yes: 'Paid. The receipt is filed with the others.', no: 'Okay. I’ll ask again on Thursday.' },
    { ask: 'The newsletter is ready for 318 people. Send it?', yes: 'Sent. I’ll tell you when the replies come in.', no: 'Fine. It stays in drafts until you say so.' },
    { ask: 'Delete 1,240 blurry photos from the shop drive?', yes: 'Deleted. You can restore them for 30 days.', no: 'Kept. Every single blurry one.' }
  ];

  const FAQ = [
    { q: 'Can I use Mochi today?', a: 'Not yet. Mochi is a concept design, and there is no app behind this page. Type a job at the bottom to say what you would use it for.' },
    { q: 'Why make an agent out of jelly?', a: 'Jelly can take any shape and still be the same jelly. You get used to one character, and it changes to fit the work instead of you learning sixteen tools.' },
    { q: 'How many pieces can it split into?', a: 'As many as the job has parts. In the hero you can pull up to four pieces off it yourself and change each one.' },
    { q: 'What can I do with it on this page?', a: 'Poke it, pull a piece off, drag the row of shapes, or type any job into the box at the top and watch it squish into that.' },
    { q: 'How is this page built?', a: 'Plain HTML, CSS and JavaScript. The jelly is ray-marched in a WebGL 2 shader on every frame, so nothing here is a video or an image.' }
  ];

  return { SHAPE, FLAVOUR, ROLES, roleFor, DAY, CREW, WISHES, FAQ };
})();
