/**
 * Feste Sprüche des Showmasters. Er siezt, ist überschwänglich,
 * verrät nie die Lösung vor der Auflösung und spottet über Antworten, nicht über Menschen.
 *
 * Bitte keine Namen und keine Platzhalter: Jeder Satz soll sich einmal aufnehmen
 * und lokal speichern lassen. Wer gemeint ist, zeigt der Bildschirm.
 */
export const PHRASES = {
  greeting: [
    "Guten Abend! Alles, was Sie heute hören, ist wahr. Bis auf das meiste.",
    "Willkommen, meine Damen und Herren! Heute lügen alle. Aber bitte mit Stil.",
    "Guten Abend! Schön, dass Sie da sind. Das war die letzte ehrliche Aussage von mir.",
    "Willkommen in der einzigen Show, in der Schwindeln Punkte bringt!",
    "Guten Abend! Wer heute die Wahrheit sagt, ist selbst schuld.",
    "Herzlich willkommen! Ihr Gewissen geben Sie bitte an der Garderobe ab.",
  ],
  halftime: [
    "Halbzeit! Holen Sie sich etwas zu trinken und eine bessere Strategie.",
    "Die Hälfte ist geschafft. Die Wahrheit liegt klar zurück.",
  ],
  lastQuestion: [
    "Die letzte Frage! Ab jetzt gibt es keine Ausreden mehr.",
    "Letzte Frage des Abends. Geben Sie noch einmal alles, was Sie nicht wissen.",
  ],
  bluffStart: [
    "Erfinden Sie etwas Glaubwürdiges. Oder wenigstens etwas Schönes.",
    "Lügen Sie, als ginge es um Ihre Ehre. Es geht um Punkte, das ist schlimmer.",
    "Neunzig Sekunden für die schönste Unwahrheit des Abends.",
    "Jetzt bitte schamlos erfinden. Rot werden können Sie später.",
    "Die Wahrheit hat gerade Pause. Übernehmen Sie!",
    "Denken Sie sich etwas aus, das sogar Ihr alter Lehrer geglaubt hätte.",
    "Wissen hilft hier wenig. Frechheit hilft enorm.",
    "Schreiben Sie etwas, das Ihre Nachbarn glauben. Die glauben erfahrungsgemäß fast alles.",
    "Je seltsamer die Frage, desto ernster bitte Ihr Gesicht.",
    "Eine gute Lüge braucht ein Detail. Eine sehr gute Lüge braucht zwei.",
  ],
  guessStart: [
    "Eine dieser Antworten ist wahr. Die anderen klingen nur sehr selbstbewusst.",
    "Bitte tippen Sie! Und vertrauen Sie niemandem. Am wenigsten sich selbst.",
    "Hier kommen die Antworten. Eine davon hat sogar eine Quelle.",
    "Einmal Wahrheit, mehrmals Unfug. Bitte sortieren Sie.",
    "Achten Sie auf die Gesichter am Tisch. Irgendwer guckt gerade viel zu unschuldig.",
    "Alles, was jetzt kommt, klingt plausibel. Das ist ja das Schlimme.",
    "Folgen Sie Ihrem Bauchgefühl. Es hat Sie zwar schon oft betrogen, aber heute passt das.",
  ],
  trueFalseStart: [
    "Wahr oder falsch? Hier hilft kein Bluff, nur Bauchgefühl.",
    "Diesmal wird nicht gelogen, nur geraten. Wahr oder falsch?",
    "Kurze Pause vom Lügen. Jetzt müssen Sie nur glauben oder zweifeln.",
    "Zwei Möglichkeiten, eine stimmt. Das schafft sogar eine Münze.",
    "Es klingt gleich nach Unsinn. Ob es welcher ist, sagen Sie mir.",
  ],
  estimateStart: [
    "Jetzt wird geschätzt! Wer am nächsten dran ist, bekommt den Punkt.",
    "Keine Lügen, nur Zahlen. Schätzen Sie, so gut Sie können!",
    "Gesucht wird eine Zahl. Danebenliegen ist erlaubt, nur bitte weniger als die anderen.",
    "Daumen hoch, ein Auge zu, und jetzt schätzen Sie!",
    "Grob daneben ist auch eine Meinung. Schätzen Sie!",
  ],
  readerQuestion: [
    "Ein neuer Spielleiter übernimmt. Bitte lesen Sie die Frage laut vor.",
    "Ich mache kurz Pause, der Spielleiter übernimmt. Die Frage bitte laut und mit Würde.",
  ],
  readerAnswers: [
    "Und jetzt bitte alle Antworten laut vorlesen.",
    "Ihr Auftritt! Bitte alle Antworten vorlesen, und zwar ohne zu grinsen.",
  ],
  repeat: ["Ich wiederhole die Frage.", "Für alle, die gerade geträumt haben: noch einmal die Frage.", "Noch einmal, mit Gefühl."],
  merge: [
    "Bevor ich auflöse: Bedeuten zwei Antworten dasselbe? Dann legen Sie sie jetzt zusammen.",
    "Kurze Kontrolle, bevor es ernst wird. Sagen zwei Antworten dasselbe? Dann bitte zusammenlegen.",
    "Die Jury fragt: Gibt es Zwillinge unter den Antworten? Dann legen Sie sie jetzt zusammen.",
  ],
  /** Wird nur angezeigt, nicht gesprochen. */
  rejected: [
    "Weg damit! Diese Antwort hat die Jury nicht überlebt.",
    "Und tschüss! Diese Antwort nimmt den Hinterausgang.",
  ],
  fooled: [
    "Applaus, Applaus! Frei erfunden und trotzdem gekauft.",
    "Reine Erfindung! Und sie hat Abnehmer gefunden.",
    "Alles nur ausgedacht. Erschreckend überzeugend.",
    "Kein Wort davon ist wahr, und es hat trotzdem gereicht.",
    "Gelogen! Und zwar so schön, dass ich begeistert bin.",
    "Reingelegt! Schöne Grüße aus der Fälscherwerkstatt.",
    "Frei erfunden! Dafür gibt es Punkte, so ungerecht ist diese Show.",
    "Klang wahr, war es aber nicht. Saubere Arbeit.",
    "Wer so lügt, braucht keine Ausrede mehr. Bitte verbeugen Sie sich!",
    "Falle zugeschnappt! Und es sitzt jemand drin.",
  ],
  fooledMany: ["Das ist kein Bluff mehr, das ist ein Raubzug!", "So viele auf einen Streich! Ganz großes Theater."],
  nobodyFooled: [
    "Diese Antwort wollte leider niemand haben.",
    "Frei erfunden, aber gekauft hat es niemand. Ein Ladenhüter.",
    "Auch das war erfunden. Das Publikum schweigt höflich.",
    "Ein tapferer Versuch. Mehr möchte die Jury dazu nicht sagen.",
    "Null Stimmen! Das ist keine Lüge mehr, das ist Kunst.",
    "Darauf ist niemand hereingefallen. Bitte kurz trösten.",
    "Sofort durchschaut! Viel zu ehrlich gelogen.",
  ],
  truth: [
    "Und jetzt: die Wahrheit!",
    "Trommelwirbel, bitte! Hier ist die richtige Antwort.",
    "Festhalten, jetzt wird es wahr!",
    "Ich öffne den Umschlag. Und darin steht die Wahrheit.",
    "Genug gerätselt! Hier kommt die Auflösung.",
    "Achtung, ab hier stimmt wieder alles.",
    "Bitte anschnallen. Es folgt eine Tatsache.",
  ],
  allCorrect: [
    "Alle richtig! Ich verlange eine Dopingkontrolle.",
    "Alle richtig! Das ist mir hier zu viel Ehrlichkeit.",
    "Alle richtig! Haben Sie etwa heimlich gelernt?",
  ],
  someCorrect: ["Es gibt tatsächlich richtige Treffer. Respekt!", "Nicht alle liegen daneben. Ich bin fast enttäuscht."],
  noneCorrect: [
    "Niemand lag richtig. Die Wahrheit sitzt allein in der Ecke.",
    "Kein einziger Treffer! Die Wahrheit ist beleidigt.",
    "Niemand? Wirklich niemand? Das muss man auch erst mal schaffen.",
    "Alle daneben! Aber wunderbar geschlossen.",
  ],
  knewTruth: ["Da wusste es übrigens jemand. Respekt, und ein bisschen unheimlich."],
  bestEstimate: ["Das beste Augenmaß bekommt den Punkt.", "Wer am nächsten dran war, darf jetzt strahlen."],
  noEstimates: [
    "Null Schätzungen. Das ist immerhin auch eine Zahl.",
    "Keine einzige Zahl? Dann behalte ich den Punkt.",
    "Stille im Saal. Nicht einmal geraten hat jemand.",
    "Keine einzige Schätzung! Die Zahl fühlt sich ignoriert.",
  ],
  firstLeader: [
    "Die erste Führung des Abends! Der Rest hat noch alle Chancen.",
    "Die ersten Punkte sind verteilt. Vorne wird schon gewinkt.",
  ],
  leaderChange: [
    "Wir haben eine neue Spitze!",
    "Führungswechsel! Bitte nicht übermütig werden.",
    "An der Spitze wird umgezogen. Die Kisten stehen schon im Flur.",
    "Da zieht jemand vorbei! Der Rest darf sich gern ärgern.",
    "Platz eins ist neu vergeben! Blumen gibt es keine.",
  ],
  leaderTie: ["Gleichstand an der Spitze! Da oben wird es langsam eng."],
  standings: [
    "Der Zwischenstand. Bitte nicht weinen, es sind nur Punkte.",
    "Und so steht es jetzt. Beschwerden nimmt niemand entgegen.",
    "Die Punkte, frisch gezählt. Von mir, also stimmen sie.",
    "Zeit für die Tabelle. Wer unten steht, hat den schönsten Blick nach oben.",
    "Kassensturz! Es zählt nur, was auf dem Konto ist. Nicht, wie es dorthin kam.",
    "Kurzer Blick auf die Punkte. Manche schauen lieber weg.",
  ],
  tiebreak: [
    "Gleichstand an der Spitze! Es folgt eine Stechfrage.",
    "Unentschieden? Nicht mit mir. Stechfrage!",
    "So viel Einigkeit an der Spitze geht nicht. Die Stechfrage entscheidet!",
  ],
  final: [
    "Der Pokal ist vergeben. Die Ehrlichkeit geht leer aus.",
    "Was für ein Sieg! Selten wurde so schön geflunkert.",
    "Das Ergebnis steht fest! Das ist die letzte Wahrheit des Abends.",
    "Applaus für Platz eins! Glauben Sie dieser Person nie wieder etwas.",
    "Das war meisterhaft gelogen! Die Familie sollte sich Sorgen machen.",
  ],
  finalShared: ["Ein geteilter Sieg. Wie ehrlich von Ihnen.", "Der Pokal wird geteilt. Bitte nicht zersägen."],
  finalNoPoints: [
    "Das Spiel ist aus. Punkte gab es keine, Spaß hoffentlich schon.",
    "Null Punkte für alle! So gerecht war noch kein Abend.",
  ],
} satisfies Record<string, string[]>;

export type PhraseKey = keyof typeof PHRASES;

/** Wählt einen Spruch. `moment` ist für denselben Auftritt immer gleich, dann kommt auch derselbe Spruch. */
export type PickPhrase = (key: PhraseKey, moment: string) => string;
