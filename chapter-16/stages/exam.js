// Panel 2: the Public Safety Devil Hunter exam. Six questions, Chainsaw Man and
// Look Back. A wrong answer only costs a heckle; you try again.

import * as audio from '../audio.js';
import { h, sleep, sfx, buzz, shake } from '../fx.js';

// The first option is always the right one; they're shuffled on screen.
const QUESTIONS = [
  {
    q: 'What does Denji dream of eating?',
    options: ['Bread with jam', 'Ramen', 'Steak', 'Curry rice'],
    right: ['DENJI', 'Jam. On bread. Every single day. Living the dream.'],
    wrong: ['DENJI', "Who's got money for that?! Think cheaper."],
  },
  {
    q: 'In Look Back, Fujino draws comics for the school paper. How many panels are they?',
    options: ['Four', 'One', 'Eight', 'Sixteen'],
    right: ['', "Yonkoma: four panels. Same as the one you're rebuilding."],
    wrong: ['', 'Count the panels in the comic you\'re putting back together…'],
  },
  {
    q: 'Power is a ____ Fiend.',
    options: ['Blood', 'Bat', 'Leech', 'Shark'],
    right: ['POWER', 'Correct! Bow before the great Power!'],
    wrong: ['POWER', 'How DARE you. Try again, and this time, think about blood.'],
  },
  {
    q: 'Where does Fujino sign her autograph for Kyomoto?',
    options: ['On the back of her jacket', 'In her sketchbook', 'On a shikishi board', 'On the classroom whiteboard'],
    right: ['', "Right on her back. That's one way to read the title."],
    wrong: ['', 'Hint: it\'s in the title. Look… back.'],
  },
  {
    q: 'When Aki makes the hand sign and says "Kon," which devil shows up?',
    options: ['Fox Devil', 'Future Devil', 'Curse Devil', 'Ghost Devil'],
    right: ['AKI', 'Kon. (That\'s what a fox says, apparently.)'],
    wrong: ['AKI', 'Wrong contract. "Kon" is the sound a certain animal makes.'],
  },
  {
    q: 'Chainsaw Man and Look Back were both made by…',
    options: ['Tatsuki Fujimoto', 'Kōhei Horikoshi', 'Gege Akutami', 'Eiichiro Oda'],
    right: ['', 'Same mangaka. Two very different ways to emotionally wreck you.'],
    wrong: ['', 'Great mangaka. Wrong one.'],
    special: { 'Kōhei Horikoshi': ['BAKUGO', "THAT'S MY CREATOR, EXTRA! WRONG MANGA!"] },
  },
];

const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

export async function run(ctx) {
  const card = h('div.paper.exam-card');
  const next = h('button.btn', { type: 'button', hidden: true }, 'Next question');
  const screen = h(
    'section.screen.exam',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, 'Panel 2 of 4'), h('h2', {}, 'Devil Hunter Exam'), h('p.how', {}, 'Public Safety wants proof you\'re a real fan. Wrong answers just get you heckled.')),
    card,
    h('div.actions', {}, next),
  );
  ctx.show(screen);

  let firstTry = 0;
  for (let n = 0; n < QUESTIONS.length; n++) {
    const Q = QUESTIONS[n];
    const correct = Q.options[0];
    const react = h('p.react', { 'aria-live': 'polite' });
    const opts = h('div.opts', { role: 'group', 'aria-label': 'Answers' });
    const dots = h('ol.dots', { 'aria-hidden': 'true' }, QUESTIONS.map((_, i) => h('li' + (i < n ? '.done' : i === n ? '.now' : ''))));
    card.replaceChildren(
      h('div.exam-top', {}, h('span.stamp', {}, 'PUBLIC SAFETY'), h('span.qnum', {}, `Q${n + 1} / ${QUESTIONS.length}`)),
      dots,
      h('p.q', { tabindex: '-1' }, Q.q),
      opts,
      react,
    );
    next.hidden = true;
    let missed = false;

    await new Promise((resolve) => {
      for (const text of shuffle(Q.options)) {
        const b = h('button.opt', { type: 'button' }, text);
        b.addEventListener('click', async () => {
          if (b.disabled || opts.classList.contains('locked')) return;
          if (text === correct) {
            opts.classList.add('locked');
            b.classList.add('right');
            b.setAttribute('aria-label', `${text}, correct`);
            for (const o of opts.children) if (o !== b) o.disabled = true;
            audio.chime();
            buzz(20);
            if (!missed) firstTry++;
            say(react, Q.right);
            next.textContent = n === QUESTIONS.length - 1 ? 'See your result' : 'Next question';
            next.hidden = false;
            next.focus({ preventScroll: true });
            next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            next.addEventListener('click', () => (audio.click(), resolve()), { once: true });
          } else {
            missed = true;
            b.disabled = true;
            b.classList.add('wrong');
            b.setAttribute('aria-label', `${text}, wrong`);
            audio.wrong();
            buzz([15, 40, 15]);
            shake(b, 5, 300);
            say(react, Q.special?.[text] || Q.wrong, true);
          }
        });
        opts.append(b);
      }
      card.querySelector('.q').focus({ preventScroll: true });
      ctx.cheat = () => [...opts.children].find((o) => o.textContent === correct).click();
    });
  }

  // The result.
  const grade = firstTry === 6 ? 'S' : firstTry === 5 ? 'A' : firstTry >= 3 ? 'B' : 'C';
  const lines = {
    S: '…Six for six. Not bad. Don\'t let it go to your head.',
    A: 'Five on the first try. You pass. Barely counts as barely.',
    B: 'You pass. Power somehow did worse.',
    C: 'You pass. I\'m told it\'s your birthday.',
  };
  ctx.state.examGrade = grade;
  ctx.save();
  const claim = h('button.btn', { type: 'button' }, 'Claim panel 2');
  card.replaceChildren(
    h('div.exam-top', {}, h('span.stamp', {}, 'PUBLIC SAFETY'), h('span.qnum', {}, 'RESULT')),
    h('div.result', {}, h('p.pass', {}, 'PASS'), h('p.grade', {}, 'Grade ', h('b', {}, grade)), h('p.firsts', {}, `${firstTry} of 6 right on the first try`)),
    h('p.react.show', {}, h('b', {}, 'KISHIBE: '), lines[grade]),
  );
  next.replaceWith(claim);
  audio.stamp();
  buzz([20, 40, 60]);
  sfx('PASS', { x: 50, y: 40, size: 80, rotate: -12, color: 'var(--blood)' });
  claim.focus({ preventScroll: true });
  ctx.cheat = () => claim.click();
  await new Promise((r) => claim.addEventListener('click', r, { once: true }));
  audio.click();
  await sleep(80);
}

function say(el, [who, line], bad = false) {
  el.replaceChildren(...(who ? [h('b', {}, `${who}: `)] : []), line);
  el.classList.toggle('bad', bad);
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}
