# Herní ekonomika

Cíl: jednoduchá, čitelná ekonomika, kde hráč vidí důsledky ceny, sortimentu,
personálu a kapacity. Žádné skryté náhody v první verzi.

## Denní smyčka

1. Spádová oblast určí potenciální zákazníky.
2. Cena, sortiment a reputace určí, kolik z nich chce přijít.
3. Personál, pokladny a formát prodejny omezí, kolik jich obchod obslouží.
4. Návštěvníci vytvoří tržby podle průměrného košíku.
5. Odečte se nákup zboží, nájem, mzdy, energie, odpad a náklady sortimentu.
6. Zisk nebo ztráta změní hotovost a reputaci.

## Rozhodnutí hráče

- **Cenová hladina 80–130 %**: nižší ceny přitáhnou zákazníky, ale sníží marži.
- **Sortiment**: širší nabídka zvyšuje návštěvnost i košík, stojí ale víc.
- **Zaměstnanci**: zvyšují kapacitu obsluhy, stojí mzdy.
- **Pokladny**: odstraňují fronty a zvyšují propustnost.
- **Upgrade formátu**: větší spádová oblast, kapacita a košík za vyšší nájem.

## Formáty

| Formát | Otevření/upgrade | Spád | Kapacita/den | Košík | Nájem/den |
| --- | ---: | ---: | ---: | ---: | ---: |
| Obchůdek na rohu | 180 000 Kč | 650 m | 420 | 240 Kč | 2 500 Kč |
| Malý supermarket | 650 000 Kč | 1 100 m | 950 | 380 Kč | 6 500 Kč |
| Supermarket | 2 500 000 Kč | 1 800 m | 2 200 | 520 Kč | 16 000 Kč |
| Hypermarket | 9 000 000 Kč | 3 200 m | 5 500 | 720 Kč | 45 000 Kč |

## Zboží a zásobování

Zákazníci se nesimulují jednotlivě. Simulují se proudy zákazníků, peníze a
zásoby:

- Každá prodejna má zásoby v kusech nebo paletách podle kategorií.
- Prodej průběžně přičítá tržby a odečítá zboží.
- Při nízkých zásobách vznikne objednávka; hráč nastaví cílovou zásobu a
  hranici pro doobjednání.
- Dodavatel má dodací lhůtu, minimální objednávku a cenu podle objemu.
- Kamion veze konkrétní palety po silnici; větší řetězec později používá
  vlastní sklady a rozvozové trasy.
- Čerstvé zboží se kazí, trvanlivé vydrží déle.
- Prázdné regály snižují prodej i reputaci.
- Příliš velké zásoby vážou hotovost a zvyšují odpad.

Začátek je záměrně jednoduchý: jeden obchod, ruční objednávky a postupné
odemykání sortimentu, zaměstnanců, většího formátu a druhé prodejny. Později
přibudou sklady, vlastní kamiony, konkurence a expanze.

## Další vrstvy

- Reálná populace ze spádové oblasti místo odhadu z poloměru.
- Konkurence v okolí a cenové války.
- Sklady, kamiony a náklady zásobování podle vzdálenosti.
- Další prodejny, města a země; kanibalizace vlastních obchodů.
- Privátní značky, akce, věrnostní program a sezónnost.
