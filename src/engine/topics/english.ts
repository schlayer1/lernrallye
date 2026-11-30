import type { AufgabenQuelle, Schwierigkeit } from '../types';
import { erstellePoolQuelle, type PoolEintrag } from './poolHelper';

const VOKABEL_POOL: PoolEintrag[] = [
  { id: 'ev1', stufe: 1, frage: 'der Hund (EN)', richtig: 'dog', falsch: ['cat', 'duck', 'frog'] },
  { id: 'ev2', stufe: 1, frage: 'die Schule (EN)', richtig: 'school', falsch: ['house', 'room', 'street'] },
  { id: 'ev3', stufe: 1, frage: 'das Buch (EN)', richtig: 'book', falsch: ['pen', 'bag', 'desk'] },
  { id: 'ev4', stufe: 1, frage: 'der Freund (EN)', richtig: 'friend', falsch: ['brother', 'teacher', 'cousin'] },
  { id: 'ev5', stufe: 1, frage: 'wasser (EN)', richtig: 'water', falsch: ['milk', 'juice', 'tea'] },
  { id: 'ev6', stufe: 1, frage: 'grün (EN)', richtig: 'green', falsch: ['blue', 'yellow', 'grey'] },
  { id: 'ev7', stufe: 1, frage: 'der Baum (EN)', richtig: 'tree', falsch: ['flower', 'grass', 'leaf'] },
  { id: 'ev8', stufe: 1, frage: 'laufen / rennen (EN)', richtig: 'run', falsch: ['sleep', 'sit', 'read'] },
  { id: 'ev9', stufe: 1, frage: 'das Fahrrad (EN)', richtig: 'bike', falsch: ['car', 'train', 'bus'] },
  { id: 'ev10', stufe: 1, frage: 'heute (EN)', richtig: 'today', falsch: ['tomorrow', 'yesterday', 'always'] },
  { id: 'ev11', stufe: 2, frage: 'der Wald (EN)', richtig: 'forest', falsch: ['mountain', 'river', 'field'] },
  { id: 'ev12', stufe: 2, frage: 'das Wetter (EN)', richtig: 'weather', falsch: ['winter', 'cloud', 'storm'] },
  { id: 'ev13', stufe: 2, frage: 'Frühstück (EN)', richtig: 'breakfast', falsch: ['dinner', 'lunch', 'snack'] },
  { id: 'ev14', stufe: 2, frage: 'Bibliothek (EN)', richtig: 'library', falsch: ['bookshop', 'cinema', 'museum'] },
  { id: 'ev15', stufe: 2, frage: 'gefährlich (EN)', richtig: 'dangerous', falsch: ['careful', 'friendly', 'boring'] },
  { id: 'ev16', stufe: 2, frage: 'erklären (EN)', richtig: 'explain', falsch: ['forget', 'answer', 'ask'] },
  { id: 'ev17', stufe: 2, frage: 'Wochenende (EN)', richtig: 'weekend', falsch: ['holiday', 'monday', 'evening'] },
  { id: 'ev18', stufe: 2, frage: 'Bahnhof (EN)', richtig: 'station', falsch: ['airport', 'bridge', 'street'] },
  { id: 'ev19', stufe: 2, frage: 'ausleihen (EN)', richtig: 'borrow', falsch: ['buy', 'lose', 'sell'] },
  { id: 'ev20', stufe: 2, frage: 'leise / ruhig (EN)', richtig: 'quiet', falsch: ['loud', 'quick', 'heavy'] },
  { id: 'ev21', stufe: 3, frage: 'Umwelt (EN)', richtig: 'environment', falsch: ['weather', 'nature', 'earth'] },
  { id: 'ev22', stufe: 3, frage: 'Entscheidung (EN)', richtig: 'decision', falsch: ['question', 'reason', 'solution'] },
  { id: 'ev23', stufe: 3, frage: 'Abenteuer (EN)', richtig: 'adventure', falsch: ['journey', 'secret', 'island'] },
  { id: 'ev24', stufe: 3, frage: 'verbessern (EN)', richtig: 'improve', falsch: ['destroy', 'repeat', 'prepare'] },
  { id: 'ev25', stufe: 3, frage: 'zuverlässig (EN)', richtig: 'reliable', falsch: ['nervous', 'famous', 'curious'] },
  { id: 'ev26', stufe: 3, frage: 'Erfahrung (EN)', richtig: 'experience', falsch: ['example', 'exercise', 'opinion'] },
  { id: 'ev27', stufe: 3, frage: 'trotzdem (EN)', richtig: 'however', falsch: ['because', 'although', 'therefore'] },
  { id: 'ev28', stufe: 3, frage: 'Ergebnis (EN)', richtig: 'result', falsch: ['mistake', 'effort', 'reward'] },
];

const VERBS_POOL: PoolEintrag[] = [
  { id: 'ir1', stufe: 1, frage: 'go (Past Simple)', richtig: 'went', falsch: ['goed', 'gone'] },
  { id: 'ir2', stufe: 1, frage: 'see (Past Simple)', richtig: 'saw', falsch: ['seed', 'seen'] },
  { id: 'ir3', stufe: 1, frage: 'eat (Past Simple)', richtig: 'ate', falsch: ['eated', 'eaten'] },
  { id: 'ir4', stufe: 1, frage: 'have (Past Simple)', richtig: 'had', falsch: ['haved', 'has'] },
  { id: 'ir5', stufe: 1, frage: 'make (Past Simple)', richtig: 'made', falsch: ['maked', 'make'] },
  { id: 'ir6', stufe: 1, frage: 'come (Past Simple)', richtig: 'came', falsch: ['comed', 'comes'] },
  { id: 'ir7', stufe: 1, frage: 'take (Past Simple)', richtig: 'took', falsch: ['taked', 'taken'] },
  { id: 'ir8', stufe: 1, frage: 'give (Past Simple)', richtig: 'gave', falsch: ['gived', 'given'] },
  { id: 'ir9', stufe: 2, frage: 'buy (Past Simple)', richtig: 'bought', falsch: ['buyed', 'brought'] },
  { id: 'ir10', stufe: 2, frage: 'bring (Past Simple)', richtig: 'brought', falsch: ['bringed', 'bought'] },
  { id: 'ir11', stufe: 2, frage: 'write (Past Simple)', richtig: 'wrote', falsch: ['writed', 'written'] },
  { id: 'ir12', stufe: 2, frage: 'swim (Past Simple)', richtig: 'swam', falsch: ['swimmed', 'swum'] },
  { id: 'ir13', stufe: 2, frage: 'think (Past Simple)', richtig: 'thought', falsch: ['thinked', 'thank'] },
  { id: 'ir14', stufe: 2, frage: 'know (Past Simple)', richtig: 'knew', falsch: ['knowed', 'known'] },
  { id: 'ir15', stufe: 2, frage: 'find (Past Simple)', richtig: 'found', falsch: ['finded', 'founded'] },
  { id: 'ir16', stufe: 2, frage: 'speak (Past Simple)', richtig: 'spoke', falsch: ['speaked', 'spoken'] },
  { id: 'ir17', stufe: 3, frage: 'go (3. Form)', richtig: 'gone', falsch: ['went', 'goed'] },
  { id: 'ir18', stufe: 3, frage: 'write (3. Form)', richtig: 'written', falsch: ['wrote', 'writed'] },
  { id: 'ir19', stufe: 3, frage: 'take (3. Form)', richtig: 'taken', falsch: ['took', 'taked'] },
  { id: 'ir20', stufe: 3, frage: 'break (3. Form)', richtig: 'broken', falsch: ['broke', 'breaked'] },
  { id: 'ir21', stufe: 3, frage: 'choose (Past Simple)', richtig: 'chose', falsch: ['choosed', 'chosen'] },
  { id: 'ir22', stufe: 3, frage: 'fly (3. Form)', richtig: 'flown', falsch: ['flew', 'flied'] },
  { id: 'ir23', stufe: 3, frage: 'forget (3. Form)', richtig: 'forgotten', falsch: ['forgot', 'forgetted'] },
  { id: 'ir24', stufe: 3, frage: 'wear (Past Simple)', richtig: 'wore', falsch: ['weared', 'worn'] },
];

const GRAMMAR_POOL: PoolEintrag[] = [
  { id: 'eg1', stufe: 1, frage: 'She ___ a fast bike.', richtig: 'has', falsch: ['have', 'having'] },
  { id: 'eg2', stufe: 1, frage: 'We ___ at school.', richtig: 'are', falsch: ['is', 'am'] },
  { id: 'eg3', stufe: 1, frage: 'He ___ like spinach.', richtig: "doesn't", falsch: ["don't", 'not'] },
  { id: 'eg4', stufe: 1, frage: 'I saw ___ elephant.', richtig: 'an', falsch: ['a', 'some'] },
  { id: 'eg5', stufe: 1, frage: 'The book is ___ the table.', richtig: 'on', falsch: ['in', 'at'] },
  { id: 'eg6', stufe: 1, frage: '___ you play football?', richtig: 'Do', falsch: ['Does', 'Are'] },
  { id: 'eg7', stufe: 1, frage: 'This is ___ dog.', richtig: 'my', falsch: ['me', 'I'] },
  { id: 'eg8', stufe: 2, frage: 'School starts ___ 8:00.', richtig: 'at', falsch: ['on', 'in'] },
  { id: 'eg9', stufe: 2, frage: 'We have English ___ Monday.', richtig: 'on', falsch: ['in', 'at'] },
  { id: 'eg10', stufe: 2, frage: 'There isn’t ___ milk left.', richtig: 'any', falsch: ['some', 'many'] },
  { id: 'eg11', stufe: 2, frage: 'I have ___ good ideas.', richtig: 'some', falsch: ['any', 'much'] },
  { id: 'eg12', stufe: 2, frage: 'Yesterday we ___ at home.', richtig: 'were', falsch: ['was', 'are'] },
  { id: 'eg13', stufe: 2, frage: 'Look! Tom ___ running.', richtig: 'is', falsch: ['are', 'does'] },
  { id: 'eg14', stufe: 2, frage: 'How ___ apples are there?', richtig: 'many', falsch: ['much', 'some'] },
  { id: 'eg15', stufe: 2, frage: 'How ___ water do we need?', richtig: 'much', falsch: ['many', 'few'] },
  { id: 'eg16', stufe: 3, frage: 'She is ___ than me.', richtig: 'taller', falsch: ['more tall', 'tallest'] },
  { id: 'eg17', stufe: 3, frage: 'That is the ___ film!', richtig: 'best', falsch: ['goodest', 'better'] },
  { id: 'eg18', stufe: 3, frage: 'If it rains, we ___ inside.', richtig: 'stay', falsch: ['stayed', 'staying'] },
  { id: 'eg19', stufe: 3, frage: 'I have lived here ___ 2020.', richtig: 'since', falsch: ['for', 'from'] },
  { id: 'eg20', stufe: 3, frage: 'We waited ___ two hours.', richtig: 'for', falsch: ['since', 'during'] },
  { id: 'eg21', stufe: 3, frage: 'The boy ___ won is Tom.', richtig: 'who', falsch: ['which', 'what'] },
  { id: 'eg22', stufe: 3, frage: 'You ___ wear a helmet.', richtig: 'must', falsch: ['mustn’t', 'can’t'] },
];

const OPPOSITES_POOL: PoolEintrag[] = [
  { id: 'eo1', stufe: 1, frage: 'Gegenteil: hot', richtig: 'cold', falsch: ['warm', 'cool'] },
  { id: 'eo2', stufe: 1, frage: 'Gegenteil: big', richtig: 'small', falsch: ['tall', 'long'] },
  { id: 'eo3', stufe: 1, frage: 'Gegenteil: fast', richtig: 'slow', falsch: ['quick', 'late'] },
  { id: 'eo4', stufe: 1, frage: 'Gegenteil: happy', richtig: 'sad', falsch: ['angry', 'tired'] },
  { id: 'eo5', stufe: 1, frage: 'Gegenteil: open', richtig: 'closed', falsch: ['near', 'short'] },
  { id: 'eo6', stufe: 1, frage: 'Gegenteil: day', richtig: 'night', falsch: ['morning', 'week'] },
  { id: 'eo7', stufe: 2, frage: 'Gegenteil: loud', richtig: 'quiet', falsch: ['quite', 'noisy'] },
  { id: 'eo8', stufe: 2, frage: 'Gegenteil: cheap', richtig: 'expensive', falsch: ['special', 'heavy'] },
  { id: 'eo9', stufe: 2, frage: 'Gegenteil: win', richtig: 'lose', falsch: ['loose', 'miss'] },
  { id: 'eo10', stufe: 2, frage: 'Gegenteil: early', richtig: 'late', falsch: ['soon', 'last'] },
  { id: 'eo11', stufe: 2, frage: '„become“ heißt …', richtig: 'werden', falsch: ['bekommen', 'bleiben'] },
  { id: 'eo12', stufe: 2, frage: '„gift“ (EN) heißt …', richtig: 'Geschenk', falsch: ['Gift', 'Gold'] },
  { id: 'eo13', stufe: 3, frage: '„chef“ (EN) heißt …', richtig: 'Koch', falsch: ['Chef / Boss', 'Lehrer'] },
  { id: 'eo14', stufe: 3, frage: '„sensible“ (EN) heißt …', richtig: 'vernünftig', falsch: ['sensibel', 'verletzt'] },
  { id: 'eo15', stufe: 3, frage: '„brave“ (EN) heißt …', richtig: 'mutig', falsch: ['brav', 'freundlich'] },
  { id: 'eo16', stufe: 3, frage: '„actually“ (EN) heißt …', richtig: 'eigentlich', falsch: ['aktuell', 'sofort'] },
  { id: 'eo17', stufe: 3, frage: 'Gegenteil: dangerous', richtig: 'safe', falsch: ['save', 'careful'] },
  { id: 'eo18', stufe: 3, frage: 'Gegenteil: polite', richtig: 'rude', falsch: ['shy', 'proud'] },
];

export function erstelleEnglischQuelle(themaId: string, schwierigkeit: Schwierigkeit): AufgabenQuelle {
  if (themaId === 'en-vokabeln') return erstellePoolQuelle(VOKABEL_POOL, schwierigkeit);
  if (themaId === 'en-verbs') return erstellePoolQuelle(VERBS_POOL, schwierigkeit);
  if (themaId === 'en-grammar') return erstellePoolQuelle(GRAMMAR_POOL, schwierigkeit);
  if (themaId === 'en-opposites') return erstellePoolQuelle(OPPOSITES_POOL, schwierigkeit);
  return erstellePoolQuelle(
    [...VOKABEL_POOL, ...VERBS_POOL, ...GRAMMAR_POOL, ...OPPOSITES_POOL],
    schwierigkeit
  );
}
