import type { AufgabenQuelle, Schwierigkeit } from '../types';
import { erstellePoolQuelle, type PoolEintrag } from './poolHelper';

const FALLEN_POOL: PoolEintrag[] = [
  { id: 'df1', stufe: 1, frage: 'Ich hoffe, ___ du kommst.', richtig: 'dass', falsch: ['das'] },
  { id: 'df2', stufe: 1, frage: 'Das Buch, ___ dort liegt.', richtig: 'das', falsch: ['dass'] },
  { id: 'df3', stufe: 1, frage: 'Er weiß, ___ es stimmt.', richtig: 'dass', falsch: ['das'] },
  { id: 'df4', stufe: 1, frage: 'Wo ___ ihr gestern?', richtig: 'seid', falsch: ['seit'] },
  { id: 'df5', stufe: 1, frage: 'Wir lernen ___ zwei Tagen.', richtig: 'seit', falsch: ['seid'] },
  { id: 'df6', stufe: 1, frage: '___ wann bist du hier?', richtig: 'Seit', falsch: ['Seid'] },
  { id: 'df7', stufe: 1, frage: 'Ihr ___ heute super schnell!', richtig: 'seid', falsch: ['seit'] },
  { id: 'df8', stufe: 1, frage: 'die heiße ___ (s/ss/ß)', richtig: 'Straße', falsch: ['Strasse'] },
  { id: 'df9', stufe: 1, frage: 'ein großes ___ (s/ss/ß)', richtig: 'Schloss', falsch: ['Schloß'] },
  { id: 'df10', stufe: 2, frage: 'Wir sehen uns bald ___.', richtig: 'wieder', falsch: ['wider'] },
  { id: 'df11', stufe: 2, frage: 'Das Auto fuhr ___ die Wand.', richtig: 'wider', falsch: ['wieder'] },
  { id: 'df12', stufe: 2, frage: 'Ich mag Pizza, ___ sie schmeckt.', richtig: 'denn', falsch: ['den'] },
  { id: 'df13', stufe: 2, frage: 'Ich sehe ___ schnellen Wagen.', richtig: 'den', falsch: ['denn'] },
  { id: 'df14', stufe: 2, frage: '___ du willst, fahren wir los.', richtig: 'Wenn', falsch: ['Wen'] },
  { id: 'df15', stufe: 2, frage: '___ triffst du auf dem Hof?', richtig: 'Wen', falsch: ['Wenn'] },
  { id: 'df16', stufe: 2, frage: 'Der Fußball ___ sehr rund.', richtig: 'ist', falsch: ['isst'] },
  { id: 'df17', stufe: 2, frage: 'Leo ___ gern einen Apfel.', richtig: 'isst', falsch: ['ist'] },
  { id: 'df18', stufe: 3, frage: 'Das Auto, ___ Lack glänzt.', richtig: 'dessen', falsch: ['desen'] },
  { id: 'df19', stufe: 3, frage: 'Er behauptet, ___ sei neu.', richtig: 'das', falsch: ['dass'] },
  { id: 'df20', stufe: 3, frage: 'Es regnet, ___ nehmen wir Schirme.', richtig: 'deshalb', falsch: ['weil'] },
  { id: 'df21', stufe: 3, frage: 'Die ___ zwischen den Bäumen.', richtig: 'Wiese', falsch: ['Weise'] },
  { id: 'df22', stufe: 3, frage: 'Er gab mir ein klares ___.', richtig: 'Maß', falsch: ['Mass'] },
  { id: 'df23', stufe: 3, frage: 'Im ___ schwimmen Fische.', richtig: 'Fluss', falsch: ['Fluß'] },
];

const WORTARTEN_POOL: PoolEintrag[] = [
  { id: 'dw1', stufe: 1, frage: 'Wortart: „schnell“', richtig: 'Adjektiv', falsch: ['Verb', 'Nomen'] },
  { id: 'dw2', stufe: 1, frage: 'Wortart: „fahren“', richtig: 'Verb', falsch: ['Nomen', 'Adjektiv'] },
  { id: 'dw3', stufe: 1, frage: 'Wortart: „Rennbahn“', richtig: 'Nomen', falsch: ['Verb', 'Adjektiv'] },
  { id: 'dw4', stufe: 1, frage: 'Wortart: „mutig“', richtig: 'Adjektiv', falsch: ['Nomen', 'Pronomen'] },
  { id: 'dw5', stufe: 1, frage: 'Wortart: „wir“', richtig: 'Pronomen', falsch: ['Adjektiv', 'Präposition'] },
  { id: 'dw6', stufe: 1, frage: 'Wortart: „auf“', richtig: 'Präposition', falsch: ['Verb', 'Adjektiv'] },
  { id: 'dw7', stufe: 1, frage: 'Wortart: „der“ (vor Hund)', richtig: 'Artikel', falsch: ['Verb', 'Adjektiv'] },
  { id: 'dw8', stufe: 2, frage: 'Wortart: „gestern“', richtig: 'Adverb', falsch: ['Adjektiv', 'Präposition'] },
  { id: 'dw9', stufe: 2, frage: 'Wortart: „weil“', richtig: 'Konjunktion', falsch: ['Präposition', 'Pronomen'] },
  { id: 'dw10', stufe: 2, frage: 'Wortart: „zwischen“', richtig: 'Präposition', falsch: ['Adverb', 'Verb'] },
  { id: 'dw11', stufe: 2, frage: 'Frage nach dem Nominativ?', richtig: 'Wer / Was?', falsch: ['Wessen?', 'Wen / Was?'] },
  { id: 'dw12', stufe: 2, frage: 'Frage nach dem Dativ?', richtig: 'Wem?', falsch: ['Wen / Was?', 'Wessen?'] },
  { id: 'dw13', stufe: 2, frage: 'Frage nach dem Akkusativ?', richtig: 'Wen / Was?', falsch: ['Wem?', 'Wessen?'] },
  { id: 'dw14', stufe: 2, frage: 'Frage nach dem Genitiv?', richtig: 'Wessen?', falsch: ['Wem?', 'Wer / Was?'] },
  { id: 'dw15', stufe: 3, frage: 'Kasus: „Ich helfe DEM Freund.“', richtig: 'Dativ', falsch: ['Akkusativ', 'Genitiv'] },
  { id: 'dw16', stufe: 3, frage: 'Kasus: „Ich sehe DEN Hund.“', richtig: 'Akkusativ', falsch: ['Dativ', 'Nominativ'] },
  { id: 'dw17', stufe: 3, frage: 'Kasus: „Das Buch DES Lehrers.“', richtig: 'Genitiv', falsch: ['Dativ', 'Akkusativ'] },
  { id: 'dw18', stufe: 3, frage: 'Kasus: „DER Fahrer gewinnt.“', richtig: 'Nominativ', falsch: ['Akkusativ', 'Dativ'] },
  { id: 'dw19', stufe: 3, frage: 'Wortart: „trotzdem“', richtig: 'Adverb', falsch: ['Präposition', 'Adjektiv'] },
  { id: 'dw20', stufe: 3, frage: 'Wortart: „dein“ (dein Helm)', richtig: 'Pronomen', falsch: ['Adverb', 'Präposition'] },
];

const ZEITEN_POOL: PoolEintrag[] = [
  { id: 'dz1', stufe: 1, frage: 'Präteritum: gehen', richtig: 'ging', falsch: ['gehte', 'gegangen'] },
  { id: 'dz2', stufe: 1, frage: 'Präteritum: fahren', richtig: 'fuhr', falsch: ['fahrte', 'gefahren'] },
  { id: 'dz3', stufe: 1, frage: 'Präteritum: sehen', richtig: 'sah', falsch: ['sehte', 'gesehen'] },
  { id: 'dz4', stufe: 1, frage: 'Präteritum: kommen', richtig: 'kam', falsch: ['kommte', 'gekommen'] },
  { id: 'dz5', stufe: 1, frage: 'Präteritum: laufen', richtig: 'lief', falsch: ['laufte', 'gelaufen'] },
  { id: 'dz6', stufe: 1, frage: 'Präteritum: sein (ich)', richtig: 'war', falsch: ['bin', 'gewesen'] },
  { id: 'dz7', stufe: 2, frage: 'Präteritum: schwimmen', richtig: 'schwamm', falsch: ['schwimmte', 'geschwommen'] },
  { id: 'dz8', stufe: 2, frage: 'Präteritum: schreiben', richtig: 'schrieb', falsch: ['schreibte', 'geschrieben'] },
  { id: 'dz9', stufe: 2, frage: 'Präteritum: springen', richtig: 'sprang', falsch: ['springte', 'gesprungen'] },
  { id: 'dz10', stufe: 2, frage: 'Präteritum: fliegen', richtig: 'flog', falsch: ['fliegte', 'geflogen'] },
  { id: 'dz11', stufe: 2, frage: 'Präteritum: ziehen', richtig: 'zog', falsch: ['ziehte', 'gezogen'] },
  { id: 'dz12', stufe: 2, frage: 'Präteritum: rufen', richtig: 'rief', falsch: ['rufte', 'gerufen'] },
  { id: 'dz13', stufe: 2, frage: 'Perfekt: „er ___ gerannt“', richtig: 'ist', falsch: ['hat', 'war'] },
  { id: 'dz14', stufe: 3, frage: 'Perfekt: „sie hat ___“ (singen)', richtig: 'gesungen', falsch: ['gesingt', 'sang'] },
  { id: 'dz15', stufe: 3, frage: 'Perfekt: „wir haben ___“ (lesen)', richtig: 'gelesen', falsch: ['gelest', 'lasen'] },
  { id: 'dz16', stufe: 3, frage: 'Präteritum: bringen', richtig: 'brachte', falsch: ['bringte', 'gebracht'] },
  { id: 'dz17', stufe: 3, frage: 'Präteritum: denken', richtig: 'dachte', falsch: ['denkte', 'gedacht'] },
  { id: 'dz18', stufe: 3, frage: 'Präteritum: helfen', richtig: 'half', falsch: ['helfte', 'geholfen'] },
  { id: 'dz19', stufe: 3, frage: 'Präteritum: wissen', richtig: 'wusste', falsch: ['wisste', 'gewusst'] },
  { id: 'dz20', stufe: 3, frage: 'Präteritum: stehen', richtig: 'stand', falsch: ['stehte', 'gestanden'] },
];

const GROSS_DEHNUNG_POOL: PoolEintrag[] = [
  { id: 'dg1', stufe: 1, frage: 'Beim ___ lernt man viel.', richtig: 'Lesen', falsch: ['lesen'] },
  { id: 'dg2', stufe: 1, frage: 'Wir ___ spannende Bücher.', richtig: 'lesen', falsch: ['Lesen'] },
  { id: 'dg3', stufe: 1, frage: 'Richtig geschrieben?', richtig: 'Fahrrad', falsch: ['Farad', 'Fahrad'] },
  { id: 'dg4', stufe: 1, frage: 'Richtig geschrieben?', richtig: 'Boot', falsch: ['Bot', 'Boht'] },
  { id: 'dg5', stufe: 1, frage: 'Richtig geschrieben?', richtig: 'Brief', falsch: ['Brif', 'Briehf'] },
  { id: 'dg6', stufe: 1, frage: 'Richtig geschrieben?', richtig: 'Sonne', falsch: ['Sone', 'Sohne'] },
  { id: 'dg7', stufe: 2, frage: 'Das ___ der Kurve macht Spaß.', richtig: 'Fahren', falsch: ['fahren'] },
  { id: 'dg8', stufe: 2, frage: 'Er will schnell ___.', richtig: 'fahren', falsch: ['Fahren'] },
  { id: 'dg9', stufe: 2, frage: 'Ich wünsche dir alles ___.', richtig: 'Gute', falsch: ['gute'] },
  { id: 'dg10', stufe: 2, frage: '___ Abend trainieren wir.', richtig: 'Heute', falsch: ['heute'] },
  { id: 'dg11', stufe: 2, frage: 'Richtig geschrieben?', richtig: 'Stuhl', falsch: ['Stul', 'Stuhll'] },
  { id: 'dg12', stufe: 2, frage: 'Richtig geschrieben?', richtig: 'Spiegel', falsch: ['Spigel', 'Spiehgel'] },
  { id: 'dg13', stufe: 2, frage: 'Richtig geschrieben?', richtig: 'Gewitter', falsch: ['Gewiter', 'Gewieter'] },
  { id: 'dg14', stufe: 3, frage: 'Es gibt nichts ___.', richtig: 'Neues', falsch: ['neues'] },
  { id: 'dg15', stufe: 3, frage: 'Am ___ waren wir im Park.', richtig: 'Morgen', falsch: ['morgen'] },
  { id: 'dg16', stufe: 3, frage: 'Wir fahren ___ früh los.', richtig: 'morgen', falsch: ['Morgen'] },
  { id: 'dg17', stufe: 3, frage: 'Richtig geschrieben?', richtig: 'Rhythmus', falsch: ['Rythmus', 'Rhytmus'] },
  { id: 'dg18', stufe: 3, frage: 'Richtig geschrieben?', richtig: 'Maschine', falsch: ['Maschiene', 'Maschinne'] },
  { id: 'dg19', stufe: 3, frage: 'Richtig geschrieben?', richtig: 'vielleicht', falsch: ['vieleicht', 'vielliecht'] },
  { id: 'dg20', stufe: 3, frage: 'Richtig geschrieben?', richtig: 'nämlich', falsch: ['nähmlich', 'nemlich'] },
];

export function erstelleDeutschQuelle(themaId: string, schwierigkeit: Schwierigkeit): AufgabenQuelle {
  if (themaId === 'de-fallen') return erstellePoolQuelle(FALLEN_POOL, schwierigkeit);
  if (themaId === 'de-wortarten') return erstellePoolQuelle(WORTARTEN_POOL, schwierigkeit);
  if (themaId === 'de-zeiten') return erstellePoolQuelle(ZEITEN_POOL, schwierigkeit);
  if (themaId === 'de-gross') return erstellePoolQuelle(GROSS_DEHNUNG_POOL, schwierigkeit);
  return erstellePoolQuelle(
    [...FALLEN_POOL, ...WORTARTEN_POOL, ...ZEITEN_POOL, ...GROSS_DEHNUNG_POOL],
    schwierigkeit
  );
}
