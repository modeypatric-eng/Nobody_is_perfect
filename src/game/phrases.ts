/**
 * Feste Sprüche des Showmasters. Er siezt, ist überschwänglich,
 * verrät nie die Lösung vor der Auflösung und spottet über Antworten, nicht über Menschen.
 * {name} wird ersetzt.
 */
export const PHRASES = {
  greeting: [
    "Guten Abend! Alles, was Sie heute hören, ist wahr. Bis auf das meiste.",
    "Willkommen, meine Damen und Herren! Heute lügen alle. Aber bitte mit Stil.",
    "Guten Abend! Halten Sie Ihre Fantasie bereit. Die Wahrheit allein wird Ihnen nicht helfen.",
  ],
  bluffStart: [
    "Erfinden Sie etwas Glaubwürdiges. Oder wenigstens etwas Schönes.",
    "Lügen Sie, als ginge es um Ihre Ehre. Es geht um Punkte, das ist schlimmer.",
    "Neunzig Sekunden für die schönste Unwahrheit des Abends.",
  ],
  guessStart: [
    "Eine dieser Antworten ist wahr. Die anderen haben nur sehr selbstbewusst geklungen.",
    "Bitte tippen Sie! Und vertrauen Sie niemandem. Am wenigsten sich selbst.",
    "Hier ist die Auswahl. Eine davon hat sogar eine Quelle.",
  ],
  trueFalseStart: [
    "Wahr oder falsch? Hier hilft kein Bluff, nur Bauchgefühl.",
    "Diesmal wird nicht gelogen, nur geraten. Wahr oder falsch?",
  ],
  estimateStart: [
    "Jetzt wird geschätzt! Wer am nächsten dran ist, bekommt den Punkt.",
    "Keine Lügen, nur Zahlen. Schätzen Sie, so gut Sie können!",
  ],
  noEstimates: ["Geschätzt hat leider niemand. Mutig, auf seine Art."],
  fooled: [
    "Applaus für {name}! Frei erfunden und trotzdem gekauft.",
    "Diese Erfindung stammt von {name}. Und sie hat Abnehmer gefunden!",
    "{name} hat sich das ausgedacht. Erschreckend überzeugend.",
  ],
  nobodyFooled: [
    "Diese Antwort von {name} wollte leider niemand haben.",
    "Ausgedacht von {name}. Gekauft hat sie niemand. Ein Ladenhüter.",
  ],
  truth: ["Und jetzt: die Wahrheit!", "Trommelwirbel, bitte. Die richtige Antwort lautet:"],
  allCorrect: [
    "Alle richtig! Ich verlange eine Dopingkontrolle.",
    "Alle richtig! Das ist mir hier zu viel Ehrlichkeit.",
  ],
  noneCorrect: [
    "Niemand lag richtig. Die Wahrheit sitzt allein in der Ecke.",
    "Kein einziger Treffer! Die Wahrheit ist beleidigt.",
  ],
  firstLeader: ["{name} legt vor! Der Rest hat noch alle Chancen.", "Die ersten Punkte sind verteilt, vorne liegt {name}."],
  leaderChange: [
    "Wir haben eine neue Spitze: {name}!",
    "Führungswechsel! {name} übernimmt. Bitte nicht übermütig werden.",
  ],
  tiebreak: ["Gleichstand an der Spitze! Es folgt eine Stechfrage.", "Unentschieden? Nicht mit mir. Stechfrage!"],
  final: [
    "Der Pokal geht an {name}. Die Ehrlichkeit geht leer aus.",
    "Sieg für {name}! Selten wurde so schön geflunkert.",
  ],
  finalShared: ["Ein geteilter Sieg für {name}. Wie ehrlich von Ihnen."],
} satisfies Record<string, string[]>;

export type PhraseKey = keyof typeof PHRASES;
