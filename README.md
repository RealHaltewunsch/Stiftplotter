# Stiftplotter Bambulab X2D by addicted2create

Ein kostenloses Browser-Werkzeug, das SVG-Dateien und Rasterbilder (PNG, WebP, JPEG) in G-Code umwandelt, damit ein 3D-Drucker (gedacht für den Bambu Lab X2D) mit einem Stifthalter als Zeichenplotter oder mit einem Schleppmesser als Schneideplotter arbeiten kann. Beim Start wählst du den Modus: **Zeichnen** oder **Schneiden**.

Alles läuft lokal in deinem Browser. Es werden keine Dateien hochgeladen und keine Daten gesendet. Die letzten Einstellungen merkt sich der Browser nur auf deinem eigenen Rechner.

> **WICHTIG: Bitte zuerst den Abschnitt „Haftungsausschluss“ und die „Sicherheitshinweise“ lesen. Die Nutzung erfolgt ausschließlich auf eigene Gefahr.**

---

## Ablauf in 6 Schritten

### 1. Stift im Stifthalter einrichten und Z-Wert ermitteln
- Stifthalter am Druckkopf anbringen und den Stift so einsetzen, dass die Stiftspitze einige Millimeter tiefer sitzt als die Düsenspitze (am besten federnd geführt).
- Papier flach und rutschfest auf dem Druckbett befestigen (Kreppband oder Magnete).
- Den Kopf vorsichtig **von oben** in kleinen Schritten absenken, bis die Stiftspitze das Papier gerade berührt.
- **Diesen Z-Wert notieren** („Z Stift unten“, Stift berührt das Papier). „Z Stift oben“ = dieser Wert + 3 bis 5 mm.
- Nie ruckartig oder zu tief fahren: Stift, Halter, Düse und Bett können beschädigt werden.

### 2. Stifthalter wieder entfernen
Das Homing darf **nicht** mit montiertem Stifthalter stattfinden, da der Kopf dabei das Bett anfährt und abtastet. Mit dem Halter ist außerdem der vordere Fahrbereich der **Düse** nicht erreichbar. Die Maschinen-Y-Untergrenze lässt den Maschinenursprung unverändert: Bei einem 256-mm-Bett und Y-Minimum 40 mm kann der Druckkopf von Maschinen-Y40 bis Y256 fahren. Sitzt die Stiftspitze 40 mm vor der Düse, erreicht sie dabei Papier-Y0 bis Y216; die hinteren 40 mm des Papiers sind nicht erreichbar. Die tatsächliche Grenze vorab prüfen und bei Bedarf Sicherheitsabstand einplanen.

### 3. G-Code mit dem Programm erstellen
1. Die Seite öffnen und eine SVG- oder Bilddatei (PNG, WebP, JPEG) laden (oder ins Fenster ziehen; Rasterbilder nur zum Zeichnen).
2. Papier- und Druckbettgröße sowie die Lage der linken unteren Papierecke eintragen. Die **Maschinen-Y-Untergrenze** (Standard 40 mm) und den **Stiftversatz nach vorne** (Standard 40 mm) getrennt prüfen. Positive Versatzwerte bezeichnen eine Spitze vor der Düse, die Umrechnung ist Maschinen-Y = Papier-Y + Versatz. Beim Schneiden ist der Halterversatz separat gespeichert und standardmäßig 0 mm (bitte messen).
3. Größe, Drehung, Versatz und Zeichenart wählen. In der Vorschau und mit der Simulation das Ergebnis prüfen.
4. Die notierten Werte bei **Z Stift oben** und **Z Stift unten** (gelbes Feld) eintragen.
5. „G-Code speichern …“ klicken, die beiden Z-Höhen bestätigen. Standardmäßig wird eine Datei mit Homing und Montagepause erzeugt. Unter „Einstellungen anzeigen“ lassen sich optional zwei getrennte Dateien erzeugen.
6. Die rote Zone in der Vorschau ist für die Spitze nicht erreichbar (die Grenzlinie selbst ist erlaubt). Die Papierposition wird immer in realen Bettkoordinaten angegeben, die Maschinenkoordinaten werden erst beim G-Code-Export berechnet. „Einpassen“ berücksichtigt sie; bei einer Verletzung wird der Export blockiert, auch wenn das Zuschneiden am Papierrand aus ist. Die G-Code-Datei(en) auf den Drucker bringen (je nach Gerät per USB-Stick, Netzwerk oder Bambu Studio). Je nach Drucker wird eine rohe `.gcode`-Datei eventuell nicht akzeptiert.

### 4. Auftrag starten (Homing, **ohne** Stifthalter)
Den Auftrag starten. Der Drucker referenziert sich, das Bett fährt auf Montagehöhe (Z oben + 50 mm) und der Kopf fährt ohne Halter in den erreichbaren XY-Bereich. Die Firmware pausiert und parkt am Auswurfschacht. Bei der optionalen Zwei-Datei-Variante startet hier nur Teil 1. Auf vollständigen Stillstand warten.

### 5. Stifthalter montieren
Stifthalter mit Stift im Stillstand am Auswurfschacht anbringen, **ohne** den Kopf per Hand stark zu verschieben. Papier prüfen. Stift und Halter auf festen Sitz prüfen.

### 6. Auftrag fortsetzen (Zeichnen, **mit** Stifthalter)
Am Drucker fortsetzen (bei zwei Dateien stattdessen Teil 2 starten) und **neben dem Drucker bleiben**, Finger am Stopp-Knopf. Beim ersten Mal zuerst eine kleine, einfache Zeichnung testen. Zeichnet der Stift nicht: „Z Stift unten“ in Schritten von 0,2 mm verringern. Drückt oder kratzt er: erhöhen.

---

## Einstellungen herunterladen und laden

Unter **Erzeugen und Speichern** lädt **Aktuelle Einstellungen herunterladen** eine lesbare JSON-Datei mit den gegenwärtig eingestellten Werten herunter. Sie enthält den aktiven Modus, Designgröße und -ausrichtung, die Raster-, Zeichen-, Papier- und Maschinenparameter sowie die gewählte Exportart. Sie funktioniert auch ohne geladenes Motiv und enthält weder Bilddaten noch G-Code. Über **Einstellungen laden …** lässt sich diese JSON-Datei wieder einlesen (auch ältere Exporte ab Version 3.10). Der gespeicherte Modus und die bekannten Einstellungswerte werden übernommen, ein bereits kompatibles geladenes Motiv wird neu berechnet. Ist noch kein Motiv geladen, bleibt die gespeicherte Platzierung eines zuvor exportierten Motivs beim nächsten Bildimport erhalten. Bilddateien und Freistellungen sind nicht in der JSON-Datei enthalten und müssen bei Bedarf separat geladen bzw. erneut vorgenommen werden. Unbekannte Felder werden ignoriert, ungültige Dateien werden abgelehnt.

## Rasterbild-Import (PNG, WebP, JPEG) (Zeichnen und Positionierplotten)

**SVG / Bild laden** unterstützt PNG-, WebP- und JPEG-Dateien direkt, ohne Vektorisierung. Das Bild wird lokal im Browser in Graustufen gelesen; volle Transparenz und Helligkeitswerte ab der Hintergrundschwelle bleiben unbemalt. Teiltransparenz wird gegen Weiß verrechnet. Die Zeichnung verwendet weiterhin die bestehenden Papierkoordinaten, die Y-Fahrgrenzen, die Montagepause und beide Zeichen-Exportformate.

Unter **Rasterbild** sind standardmäßig die Hintergrundschwelle 240 (von 255), 8 Graustufen, 0,30 mm minimaler und 1,40 mm maximaler Linienabstand sowie 45° Schraffurwinkel eingestellt. Dunkle Tonwerte erhalten engere und helle weitere Schraffurlinien. Die optionale Kreuzschraffur zeichnet in dunklen Bereichen eine zweite, um 90° gedrehte Lage. Die Stiftbreite verändert lediglich die Vorschau; die tatsächliche Strichbreite hängt vom verwendeten Stift ab. Änderungen werden sofort neu berechnet. An Tonwertübergängen können unterschiedliche Schraffurraster zusammentreffen; die kürzeste gezeichnete Linie ist einstellbar (Standard 0,15 mm). Für einfarbige Schrift und Logos nutzt der Modus **Einfarbig** für alle Pixel unter der Schwelle den minimalen Abstand, statt farbige Schrift als helles Grau zu schraffieren. Große Rasterbilder werden zur Verarbeitung auf höchstens 2048 Pixel je Seite herunterskaliert. Sehr aufwendige Rasterbilder werden mit einer Fehlermeldung begrenzt. Schneiden bleibt auf SVG beschränkt.

**Strichzeichnungen und Schrift (ab Version 3.7):** Die Verarbeitung bietet „Automatisch“, „Schraffur“ und „Mittellinien“. Es sind 1–16 Graustufen möglich, auch bei Hintergrundschwelle 255. In der Automatik aktiviert eine Graustufe die Mittellinienerkennung; mehrere Graustufen verwenden die Schraffur. Mittellinien reduzieren die Vordergrundpixel auf ein einpixeliges Gerüst, verfolgen dessen zusammenhängende Linien und geben diese unmittelbar als Stiftpfade aus. Dünne Striche und geschlossene Schleifen benötigen dadurch keine querlaufenden Schraffurstücke. Breite Vollflächen werden dabei bewusst vereinfacht; für solche Motive oder Fotos stattdessen Schraffur wählen. Bei expliziter Schraffur mit einer Graustufe wird für alle Vordergrundpixel der minimale Linienabstand verwendet. Eine Schwelle von 255 nimmt jedes nicht vollständig weiße Pixel mit, einschließlich möglicher Kompressionsartefakte in WebP/JPEG. Bei Störungen die Schwelle senken.

**Kombiniert (ab Version 3.8):** Der zusätzliche Verarbeitungsmodus „Kombiniert (Mittellinien + Schraffur)“ bestimmt die lokale Strichbreite anhand der Originalpixel, der tatsächlichen Größe des Motivs auf dem Papier und der eingestellten Stiftbreite. Schmale Bereiche werden als Mittellinien nachgezeichnet, breitere Striche und Vollflächen werden schraffiert. Weiße Aussparungen werden nicht gefüllt. Es können eine oder mehrere Graustufen sowie optional Kreuzschraffur verwendet werden. Die Stiftbreite (Standard 0,40 mm) beeinflusst hier zusätzlich zur Vorschau die automatische Trennung der beiden Bereiche. Für deckende schwarze Flächen den minimalen Linienabstand höchstens so groß wie die Stiftbreite wählen (Standard 0,30 mm). Die geometrische Trennung und die Wiedergabe der realen Strichbreite sind Näherungen und hängen von Bildauflösung, Größe, Stift und Tinte ab. Die bisherigen drei Verarbeitungsmodi bleiben unverändert verfügbar.

**Strichzeichnung (Linien + Konturfüllung, ab Version 3.9):** Für gescannte oder fotografierte Tuschezeichnungen, Skizzen, Schrift und Linienmotive gibt es einen eigenen Modus. Er verfolgt die ursprünglichen Striche als Mittellinien und füllt breitere Bereiche mit interpolierten, nach innen versetzten Konturen statt mit querlaufender Schraffur. Die Verarbeitung ist einfarbig; Schraffurwinkel und Graustufen sind in diesem Modus nicht relevant. Der minimale Linienabstand bestimmt den Abstand der Füllkonturen. Die Option **Papierstruktur filtern** (Standard 45, 0 = aus) berücksichtigt die örtliche Hintergrundhelligkeit; schwache Pixel, die mit dunkler Tinte verbunden sind, bleiben erhalten. Bei blassen Details den Filter reduzieren, bei sichtbarer Papierkörnung erhöhen oder die Hintergrundschwelle senken. Für Bilder mit viel leerem Rand vergrößert **Motiv freistellen & einpassen** das tatsächliche Motiv unter Berücksichtigung der aktuellen Hintergrundschwelle und des Filters auf die verfügbare Papierfläche. **Originalausschnitt** stellt die vollständige Bildfläche wieder her; das Originalbild bleibt unverändert. Die bisherigen Rasterverfahren bleiben verfügbar. Bei Fotos mit großen gleichmäßigen Grauflächen weiterhin Schraffur wählen.

## Pfadoptimierung: weniger Z-Hops (ab Version 3.11)

Unter **Stift und Maschine** ist **Z-Hops bei verbundenen Linien reduzieren** standardmäßig aktiviert. Vor der G-Code-Erzeugung werden gemeinsame Endpunkte, Kreuzungen, Verzweigungen und überlappende Linien zu einem Liniennetz verbunden und als möglichst lange zusammenhängende Zeichenpfade abgefahren. Bei Rasterbildern können auch sehr kurze Verbindungen zwischen sich berührenden Stiftstrichen entstehen (höchstens eine eingestellte Stiftbreite, begrenzt auf 0,50 mm); weiter auseinanderliegende Linien werden nicht mit Tinte verbunden. **Max. Nachzeichnen [mm]** (Standard 0,30 mm, doppelte voreingestellte kürzeste Rasterlinie) erlaubt, kurze vorhandene Strecken erneut zu zeichnen, wenn dies einen Stifthub spart. Mit 0 mm wird auf dieses Nachzeichnen verzichtet. Vorschau, Z-Hop-Anzahl, Zeitschätzung sowie G-Code- und Bambu-Export verwenden die optimierten Pfade. Bei besonders komplexen Motiven kann die Verbindung aus Performancegründen auf gemeinsame Endpunkte begrenzt sein. Der Schneidemodus und die Reihenfolge des Schraffur-Testmusters bleiben unverändert.

## Schraffur-Testmuster (nur Zeichnen)

Anstelle einer SVG-Datei kann über **Testmuster laden** ein beschriftetes Raster erzeugt werden. Der Knopf stellt automatisch A5 quer (210 × 148 mm) mit 10 mm Rand ein. Zehn Linienabstände zwischen dem eingestellten Minimum und Maximum und zehn Winkel von 0° bis 45° in 5°-Schritten ergeben 100 Kombinationen. Optional einfache Schraffur, Kreuzschraffur oder beide nebeneinander bzw. übereinander im Vergleich (200 Felder). Die Beschriftungen sind echte einlinige Stiftpfade. Die Matrix füllt den erreichbaren Bereich innerhalb des Rands, unabhängig vom Seitenverhältnis. Vor allen Beschriftungen und Schraffuren wird ein geschlossener Außenrahmen um diese Fläche gezeichnet. Damit lässt sich die Papierposition bereits zu Beginn prüfen. Eine Änderung der Vergleichsauswahl aktualisiert das Muster sofort. Die tatsächlichen Linienabstände bleiben in Millimetern erhalten. Z-Höhen und Geschwindigkeiten sind für alle Felder gleich.

## Positionierplotten (Werkstück/Postkarte)

Im Modus **Positionierplotten** dient ein A5-Träger (Standard quer) als Positionierhilfe. Der Nutzer gibt Werkstückbreite, -höhe, Dicke (Standard 0,30 mm) und gegebenenfalls den Versatz des Werkstücks gegenüber der Mitte des erreichbaren Trägers an. Das Motiv wird auf dem Werkstück positioniert und auf dessen Zeichenrand beschnitten. Die Vorschau zeigt das Werkstück hellblau, den gezeichneten Positionierrahmen blau und das Motiv schwarz. Die einstellbare Rahmenzugabe beträgt standardmäßig 0,5 mm je Seite (insgesamt 1 mm mehr Breite und Höhe; z. B. 81 × 41 mm für ein 80 × 40 mm Etikett). Die Werkstück- und Motivmaße bleiben unverändert.

Der einzelne G-Code-Auftrag führt nacheinander aus:
1. Homing ohne Stifthalter und Montagepause (wenn Homing aktiviert).
2. Positionierrahmen inklusive Rahmenzugabe auf den Träger zeichnen.
3. Bett absenken, Werkstückpause.
4. Postkarte im Stillstand mittig mit gleichmäßigem Abstand zum Rahmen fixieren, manuell fortsetzen.
5. Motiv mit automatisch erhöhten Z-Höhen (Z oben/unten + Postkartendicke) zeichnen.

Es erfolgt kein erneutes Homing und keine Ursprungsverschiebung. Die Z-Werte beziehen sich auf das Trägerpapier. Die Pause mit bereits montiertem Stifthalter und die tatsächliche Kartenstärke vor dem Zeichnen praktisch prüfen. Hände vor dem Fortsetzen aus dem Druckraum nehmen.

---

## Standard: Eine Datei mit Montagepause

In den Maschineneinstellungen „G28 (Homing) am Anfang“ aktiviert lassen und „Zwei Dateien“ deaktivieren. Die Datei enthält Homing **ohne Halter**, eine Montagehöhe von Z oben + 50 mm (maximal Z256), eine erreichbare XY-Position und den Bambu-Pausenbefehl `M400 U1`. Nach manueller Fortsetzung stellt der G-Code zunächst die Montagehöhe wieder her und fährt bei unverändert abgesenktem Bett über den ersten Zeichenpunkt. Ein `M400` stellt sicher, dass die XY-Fahrt abgeschlossen ist, bevor sich der Stift ausschließlich in Z dem Papier nähert. Erst nach vollständigem Absetzen beginnt der erste Strich. Dieselbe Reihenfolge gilt nach der Werkstückpause und beim Start der zweiten Datei.

Der Auswurfschacht ist am X2D für die Montage des getesteten Stifthalters geeignet. Nur bei vollständigem Stillstand montieren und vor dem Fortsetzen Hände aus dem Druckraum nehmen. Bei anderen Haltern oder einer anderen Firmware die Freigängigkeit separat prüfen; die Zwei-Datei-Variante bleibt verfügbar. Im Schneidemodus sind weiterhin zwei Dateien voreingestellt, da der Klingenhalter nicht auf dieselbe Weise überprüft wurde.

---

## WLAN-Export für Bambu Studio (X2D)

Unter **Erzeugen / Speichern → Dateiformat** kann alternativ zum normalen `.gcode` das Format **Bambu Studio / X2D (.gcode.3mf)** ausgewählt werden. Es ist für den X2D mit 0,4-mm-Düsen, Textured PEI und einem einzelnen Zeichen- oder Positionierauftrag inklusive Homing vorgesehen. Die Datei enthält den unveränderten Plotter-G-Code samt Prüfsumme, Vorschaubild und minimalen Drucker-Metadaten. PLA ist nur eine formale Materialangabe (0 g); es gibt keine Extrusions- oder Heizbefehle.

1. `.gcode.3mf` speichern und in Bambu Studio über **Datei → Projekt öffnen** laden. Nicht erneut slicen.
2. Die 3D-Ansicht bleibt mangels Extrusion leer. Die normale Plotter-Vorschau bleibt die Kontrolle der Zeichenwege.
3. Zunächst nur an den Druckerspeicher senden, nicht unbeaufsichtigt starten. Zusätzliche automatische Kalibrierungen deaktivieren. Den Ablauf zuerst vollständig ohne Stifthalter testen und dabei am Drucker bleiben.

Seit Version 3.4 enthalten die Zeichen- und Schnittaufträge (auch als rohe `.gcode`) die geschätzte Gesamtzeit im G-Code-Kopf und laufende Statusmeldungen `M73 P… R…` (Prozent und Restminuten). Die Gesamtzeit entspricht der Schätzung auf der Webseite und dem `prediction`-Wert im 3MF-Container. Die Zwischenwerte werden nach den bekannten Fahrwegen und Vorschüben verteilt, nach einer manuellen Pause erneut gemeldet und vor Abschluss nicht auf null gesetzt. Homing und Dauer manueller Pausen sind nicht vorhersagbar; die echte Dauer kann abweichen. Die separate reine Homing-Datei enthält keine Zeitschätzung.

Import und aktivierter Druckknopf wurden mit Bambu Studio 2.9.2.65 geprüft. Die tatsächliche Übertragung und Ausführung auf dem X2D per WLAN sind noch nicht praktisch verifiziert. Der normale `.gcode`-Export bleibt verfügbar und voreingestellt.

## Bed-Mesh / Höhenkorrektur (Recherche)

Das X2D-Profil in Bambu Studio nutzt `G29 A1` bzw. `G29 A2` mit einem rechteckigen Messbereich und `G29.2 S1` zur Aktivierung der Kompensation. Anzahl und Verteilung der Messpunkte bestimmt die Firmware; eine exakt fünfpunktige Messung, eine kalte Messung außerhalb des normalen Startablaufs sowie eine XY-Verschiebung des Meshs sind für den X2D noch nicht verifiziert.

Vor der Montage kann die Düse auch die vorderen Papierkoordinaten erreichen. Die Höhenmessung müsste an den tatsächlichen Papierkoordinaten erfolgen. Bei einem Stiftversatz von 40 mm nach vorne wird der an Düsen-Y60 ermittelte Höhenwert später bei Maschinen-Y100 benötigt. Ein unverändert im Maschinenkoordinatensystem verwendetes Mesh löst diesen Versatz nicht zuverlässig. Daher ist derzeit weder ein experimenteller G29-Aufruf noch eine Ursprungsverschiebung im Plotter-G-Code enthalten. Für eine korrekte Höhenkompensation sind entweder versetzbare Firmware-Messwerte oder vom Generator interpolierte, separat ermittelte Höhenwerte nötig.

---

## Modus „Schneiden“ (Schleppmesser)

Im Schneidmodus werden nur die **Konturen** des SVG geschnitten (Löcher inklusive, keine Füllung). Innenkonturen werden zuerst geschnitten, der Außenrand zuletzt. Das Programm gleicht den Versatz der Klinge aus (Bögen an Ecken, Überschnitt bei geschlossenen Formen). Typischer Einsatz: Aufkleber aus Vinylfolie mit Trägerpapier („Kiss-Cut“: Folie ganz, Trägerpapier nicht durchschneiden).

Ablauf wie beim Zeichnen, mit diesen Unterschieden:
1. Klinge in den Klingenhalter einsetzen (Klinge nur wenig herausstehen lassen) und den Halter am Druckkopf befestigen. Den Halter noch **nicht** für das Homing montiert lassen.
2. Material plan und rutschfest auf eine **Schneidunterlage oder Opferplatte** legen. Die Bauplatte muss geschützt sein.
3. Z-Wert („Z Klinge unten“) von oben in kleinen Schritten ermitteln und mit einem **Probeschnitt** auf einem Reststück prüfen. Folie ganz durch, Trägerpapier nicht.
4. Klingenversatz, Eckenwinkel und Überschnitt bei Bedarf anpassen (Erklärung über das „?“).
5. Text und Formen in Inkscape in Pfade umwandeln. Linienschriften (Hershey) sind zum Schneiden ungeeignet.
6. G-Code speichern, Teil 1 (Homing) ohne Klingenhalter starten, dann den Klingenhalter montieren und Teil 2 (Schneiden) starten.

Der Klingenhalter ist starr und gleicht keine Höhenunterschiede aus. Nur plan aufliegendes, dünnes Material schneiden (Folie, Papier).

---

## Sicherheitshinweise und Warnungen

- **Nie unbeaufsichtigt laufen lassen.** Besonders beim ersten Durchlauf mit einer neuen Konfiguration anwesend bleiben und jederzeit stoppen können.
- **Kollisionsgefahr:** Falsche Z-Werte, falsche Papier- oder Bettmaße oder ein falsch montierter Halter können dazu führen, dass der Stift, der Halter, die Düse, das Heizbett oder die Bauplatte beschädigt werden. Immer zuerst die Z-Werte vorsichtig von oben ermitteln und prüfen.
- **Schneiden:** Die Klinge ist scharf, es besteht Schnittverletzungsgefahr beim Ein- und Ausbauen und beim Einstellen. Ein falscher Z-Wert kann die Klinge ins Heizbett oder die Bauplatte treiben. Immer eine Opferunterlage verwenden und Z von oben herantasten. Seitliche Schneidkräfte belasten den Druckkopf, deshalb niedrige Geschwindigkeit und Beschleunigung. Nur dünnes Material schneiden.
- **Zweite Düse / Anbauteile:** Bei Druckern mit mehreren Düsen oder Werkzeugen darf nichts über Papier oder Stift schleifen.
- **Düse und Bett bleiben kalt.** Der erzeugte G-Code enthält keine Heizbefehle. Prüfe das trotzdem selbst im G-Code und am Drucker. Bei heißer Düse oder heißem Bett besteht Verbrennungs- und Brandgefahr.
- **Bewegliche Teile:** Nicht in den Arbeitsbereich greifen, solange der Drucker läuft. Quetsch- und Verletzungsgefahr. Haare, Kleidung und Schmuck fernhalten.
- **Stifthalter sicher befestigen**, damit er sich während der Bewegung nicht löst und herunterfällt. Der Halter muss für den Drucker und die Last geeignet sein.
- **Geschwindigkeit und Beschleunigung niedrig halten.** Hohe Werte erzeugen Vibrationen, schlechte Linien und Verschleiß. Am Drucker ein ruhiges Geschwindigkeitsprofil (Silent/Standard) wählen, da höhere Profile die Werte im G-Code überschreiben können.
- **Keine Garantie für Funktion und Kompatibilität.** Ob dein Drucker rohe G-Code-Dateien annimmt, ob nach dem Homing die Position erhalten bleibt und ob das Verfahren mit deiner Firmware funktioniert, ist nicht zugesichert. Firmware-Updates können das Verhalten ändern.
- **Garantie und Gewährleistung:** Der Einsatz eines Druckers abseits seiner vorgesehenen Verwendung kann Herstellergarantie und Gewährleistung beeinträchtigen. Das klärst du selbst mit dem Hersteller oder Händler.
- **Fremde Inhalte:** Lade nur SVG-Dateien, an denen du die nötigen Rechte hast. Für die Inhalte, die du zeichnest, bist du selbst verantwortlich.
- **Stromausfall, Papierstau, Fehlfunktionen:** Bei jeder Auffälligkeit (Geräusche, Rutschen, falsche Bewegungen) sofort stoppen und den Drucker ausschalten.
- **Kinder und Tiere** vom laufenden Drucker fernhalten.
- **Der erzeugte G-Code ist vor dem Start eigenverantwortlich zu prüfen.** Eine Simulation in der Vorschau ersetzt keine Kontrolle.

---

## Haftungsausschluss (Nutzung auf eigene Gefahr)

1. **Keine Gewähr.** Dieses Programm und alle zugehörigen Inhalte (Software, Anleitung, Hinweise) werden unentgeltlich, „wie besehen“ („as is“) und ohne jede Zusicherung oder Gewährleistung bereitgestellt, weder ausdrücklich noch stillschweigend. Das gilt insbesondere für Richtigkeit, Vollständigkeit, Fehlerfreiheit, Eignung für einen bestimmten Zweck und Verfügbarkeit.
2. **Nutzung auf eigene Gefahr.** Die Nutzung des Programms (Zeichnen und Schneiden), das Erzeugen, Übertragen und Ausführen von G-Code sowie jede Veränderung oder zweckfremde Verwendung eines 3D-Druckers erfolgen ausschließlich auf eigene Gefahr und eigenes Risiko. Du bist allein verantwortlich dafür, den G-Code zu prüfen, deinen Drucker sicher zu betreiben und alle Sicherheitsvorkehrungen zu treffen.
3. **Haftungsbeschränkung.** Soweit gesetzlich zulässig, ist die Haftung des Autors für Schäden jeder Art ausgeschlossen, die aus der Nutzung oder Nichtnutzbarkeit des Programms oder der Anleitung entstehen. Dazu zählen insbesondere Schäden an Druckern, Zubehör, Stifthalter, Klingen und Klingenhalter, Werkstücken oder anderen Sachen, Datenverlust, Folgeschäden, entgangener Gewinn sowie Garantie- und Gewährleistungsverluste gegenüber Dritten.
4. **Gesetzliche Grenzen.** Dieser Haftungsausschluss gilt nicht, soweit das Gesetz zwingend eine Haftung vorsieht, insbesondere nicht bei Vorsatz, bei grober Fahrlässigkeit, bei der Verletzung von Leben, Körper oder Gesundheit sowie bei zwingender Haftung nach dem Produkthaftungsgesetz. Bei der unentgeltlichen Überlassung gilt im Übrigen der gesetzlich vorgesehene Haftungsmaßstab.
5. **Keine Beratung.** Die Hinweise sind allgemeine Erfahrungs- und Sicherheitshinweise und keine Fachberatung. Sie ersetzen weder die Bedienungsanleitung und Sicherheitshinweise des Druckerherstellers noch eigene Sorgfalt.
6. **Keine Verbindung zum Hersteller.** Dies ist ein privates, inoffizielles Hobbyprojekt. Es steht in keiner Verbindung zu Bambu Lab und wird von diesem weder unterstützt noch geprüft. „Bambu Lab“, „X2D“ und weitere Produktnamen sind Marken ihrer jeweiligen Inhaber und werden nur zur Beschreibung der Kompatibilität genannt.
7. **Eigene Verantwortung für Inhalte.** Für selbst geladene SVG-Dateien und die damit erzeugten Zeichnungen (z. B. Urheberrechte, Markenrechte) bist du selbst verantwortlich.
8. **Salvatorische Klausel.** Sollte eine Bestimmung dieses Haftungsausschlusses ganz oder teilweise unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.

Mit der Nutzung des Programms erklärst du dich mit diesen Bedingungen einverstanden. Wenn du nicht einverstanden bist, nutze das Programm bitte nicht.

---

## Lizenz

MIT License

Copyright (c) addicted2create

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### Etiketten-Editor

Über **Design → Etiketten-Editor …** können Geschenk-Etiketten gestaltet werden. Standard: 80 × 40 mm mit 20 mm freier Fläche links. Die vier Eckmotive sind einzeln auswählbar, verschiebbar und skalierbar. Der Text verwendet echte Hershey-Linienschriften (Schreibschrift, Sans, Serif); Name für Name kann aus einer mehrzeiligen Liste gewählt werden. Lange Texte werden automatisch an die verfügbare Breite angepasst. Das Layout wird im Browser gespeichert.

Die 16 Weihnachtsmotive stammen aus der vom Fork-Inhaber bereitgestellten Vorlage `OGFBV61.eps`. Nur die extrahierten Motivpfade werden mitgeliefert. Die ursprüngliche Grafik kann alternativ über den EPS-Knopf geladen werden; der eingeschränkte Parser liest diese konkrete Adobe-EPS-Vorlage als Daten, ohne PostScript auszuführen. Er ist kein allgemeiner EPS-Interpreter.

**SVG speichern** erzeugt reine Pfade mit einem `data-plotter-layout="label"`-Attribut und dem vollständigen physischen ViewBox-Rahmen. Beim Laden im Stiftplotter werden Positionierplotten, Werkstückgröße, Motivbreite und Nullversatz automatisch eingestellt. Die ausgesparte Fläche wird nicht durch Einpassen entfernt. **Im Positionierplotter verwenden** übergibt die aktuelle SVG direkt. Maschinenparameter und Werkstückdicke werden weiterhin im Plotter eingestellt. Für jedes Etikett kann der nächste Name gewählt und ein eigener Auftrag erzeugt werden.

Die Hershey-Schriften liegen mit ihren Original-Lizenzhinweisen unter `label-fonts/` (Quelle: hersheytext 2.0.0, SVG-Fonts). Die Original-EPS selbst ist nicht Bestandteil des Repositories.

### Batch-Positionierplotten

**Design → Batch: mehrere Motive laden …** lädt bis zu 50 SVG-, PNG-, WebP- oder JPEG-Dateien in eine Warteschlange und wechselt zum Positionierplotten. Weitere Motive lassen sich hinzufügen; mit ↑ / ↓ wird die Reihenfolge geändert, „Entfernen“ entfernt das ausgewählte Motiv. Die Vorschau und Simulation zeigen jeweils nur das gewählte Werkstück, die Zeitschätzung und der Export gelten für den gesamten Auftrag. Normale Motive werden einzeln zentriert und in das gemeinsame Werkstückformat eingepasst. Etiketten-SVGs behalten ihre vollständigen Maße, inklusive der unbeschrifteten Fläche. Unterschiedliche Etikettenmaße innerhalb einer Warteschlange werden abgelehnt.

Alle Werkstücke müssen dieselben Maße und dieselbe Materialdicke haben; das Trägerpapier bleibt fixiert. Der G-Code referenziert einmal ohne Halter, pausiert für die Montage, zeichnet genau einen Positionierrahmen und pausiert zum Einlegen des ersten Werkstücks. Nach jeder Zeichnung bis auf die letzte wird das Bett auf sichere Wechselhöhe abgesenkt, der Kopf in die Montageposition gefahren und mit `M400 U1` pausiert. Das fertige Werkstück entnehmen und das nächste mittig im selben Rechteck fixieren. Nach Fortsetzung wird jeweils zuerst der erste XY-Punkt bei unveränderter Wechselhöhe angefahren und erst dort Z angenähert. Der X2D-Versatz und die Z-Korrektur gelten für jedes Motiv. Export erfolgt als eine `.gcode`- oder `.gcode.3mf`-Datei. Die Namen stehen in der Warteschlange und in den G-Code-Kommentaren, nicht als separate Anzeige auf dem Drucker. Manuelle Wartezeit ist nicht Teil der Zeitschätzung.

Im Etiketten-Editor über **Alle Namen als Batch plotten** die ganze Namensliste direkt an den Plotter übergeben; ein separater SVG-Download je Name ist nicht erforderlich.
