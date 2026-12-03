# Writes the question set of the game's ciphers (sets/sifry/index.json, OQSE 1.0) from the list
# below. IDs are UUIDv7 made from a fixed time and the question's number, so they stay the same
# when the set is written again (progress is kept by item IDs): add new questions at the end.
# Tags obtiznost-1/2/3 are the game's tiers (the game asks choices and true/false; numbers,
# sorting and pairs are for other games, e.g. Knight's March); the first option is the right one
# here, the game and Memizy shuffle them.
# Usage: python tools/make_quiz.py
import json
import os

BASE_MS = 1796227200000  # 2026-12-02 00:00 UTC


def uuid7(n):
    t = BASE_MS + n
    h = f'{t:012x}7{n:03x}8{n:015x}'
    return f'{h[0:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:32]}'


# (tier, kind, question, [right, wrong…] or True/False, explanation)
Q = [
    # --- lehké -----------------------------------------------------------------------------
    (1, 'mcq', 'Co jazykový model při psaní textu dělá pořád dokola?', ['Odhaduje další token', 'Hledá hotovou odpověď v databázi', 'Kopíruje věty z internetu', 'Překládá text z angličtiny'],
     'Model text píše po kouscích: spočítá pravděpodobnosti možných dalších tokenů, jeden vybere a pokračuje znovu.'),
    (1, 'mcq', 'Co je token?', ['Slovo nebo kousek slova', 'Heslo, kterým se přihlásíte k AI', 'Vždy jedna celá věta', 'Vždy jedno písmeno'],
     'Model nevidí písmena ani celá slova, ale tokeny – časté kousky textu. Krátké běžné slovo bývá jeden token, vzácné slovo několik.'),
    (1, 'tf', 'Model si sám od sebe pamatuje naše včerejší konverzace, i když mu je nikdo znovu nepředá.', False,
     'Model si mezi konverzacemi nic nepamatuje. Vidí jen to, co je v kontextovém okně. „Paměť“ v aplikacích znamená, že aplikace vloží poznámky do kontextu.'),
    (1, 'mcq', 'Co je kontextové okno?', ['Kolik textu model vidí naráz', 'Okno aplikace, ve kterém píšete chat', 'Čas, po který model smí přemýšlet', 'Seznam témat, o kterých nesmí mluvit'],
     'Kontextové okno je všechno, co model při odpovědi „vidí“: zadání, celou konverzaci a přiložené texty. Co se do něj nevejde, pro model neexistuje.'),
    (1, 'tf', 'Česká věta má obvykle víc tokenů než stejně dlouhá anglická.', True,
     'Tokenizéry vznikly hlavně na angličtině. Česká slova se skloňují a mají diakritiku, takže se dělí na víc kousků.'),
    (1, 'mcq', 'Co ovlivňuje teplota (temperature)?', ['Náhodnost výběru dalšího tokenu', 'Jak rychle model píše odpověď na dotaz', 'Kolik korun stojí jedna odpověď', 'Jak dlouhé odpovědi model smí psát'],
     'Nízká teplota = model skoro vždy vybere nejpravděpodobnější token (nudné, ale jisté). Vysoká teplota = častěji vybere i méně pravděpodobné (kreativní, ale i nesmysly).'),
    (1, 'tf', 'Při teplotě 0 model vybírá vždy nejpravděpodobnější token.', True,
     'Teplota 0 vypne losování: v každém kroku vyhraje token s nejvyšší pravděpodobností.'),
    (1, 'mcq', 'Co je embedding?', ['Seznam čísel popisující význam', 'Obrázek v hodně malém rozlišení', 'Zašifrované heslo, kterým se model chrání', 'Zvláštní druh tokenu na konci věty'],
     'Embedding je vektor – seznam stovek čísel. Texty a obrázky s podobným významem mají podobné vektory.'),
    (1, 'mcq', 'Jak vypadají vektory dvou textů s podobným významem?', ['Míří podobným směrem', 'Míří přesně opačným směrem', 'Jsou na sebe vždy kolmé', 'Mají vždy délku nula'],
     'Podobný význam = podobný směr vektoru. Proto se podobnost měří úhlem mezi vektory.'),
    (1, 'mcq', 'Co dělal radar ve hře?', ['Porovnával vektory dotazu a snímků', 'Hledal stejná slova v titulcích videa', 'Posílal každý dotaz do ChatGPT', 'Procházel všechny díly jeden po druhém'],
     'Radar převedl váš popis na vektor a porovnal ho s vektory všech snímků seriálu. Vrátil ty, které mířily nejpodobněji.'),
    (1, 'tf', 'Radar ve hře potřeboval, aby ve videu byla slova, třeba titulky.', False,
     'Videa byla bez zvuku i titulků. Radar porovnával význam vašeho textu s obsahem obrazu – oba převedl na vektory ve stejném prostoru.'),
    (1, 'mcq', 'Co znamená RAG?', ['Model si najde podklady a odpoví z nich', 'Model se před každou odpovědí učí od nuly', 'Model smí odpovídat jen ano, nebo ne', 'Model místo textu kreslí obrázky'],
     'RAG (retrieval-augmented generation): najdi relevantní kousky textu, vlož je do kontextu a teprve pak odpovídej.'),
    (1, 'mcq', 'Co je kompaktace konverzace?', ['Shrnutí starší části konverzace', 'Smazání celé konverzace a začátek od nuly', 'Zrychlení připojení k internetu', 'Zmenšení modelu, aby běžel na mobilu'],
     'Když se konverzace blíží konci kontextového okna, aplikace starší část shrne a pokračuje se shrnutím místo původního textu.'),
    (1, 'tf', 'Při kompaktaci konverzace se můžou ztratit detaily.', True,
     'Shrnutí je kratší než originál – co se do něj nedostane, model už nevidí.'),
    (1, 'mcq', 'Proč model „přemýšlí“, než odpoví?', ['Píše si mezikroky, které pomůžou', 'Čeká, až se uvolní místo na serveru', 'Hledá na Googlu, co odpovědět', 'Dělá to jen naoko, nic se tam neděje'],
     'Přemýšlení jsou tokeny napsané před odpovědí – jako papír na čmárání. Každý další token vidí předchozí mezikroky, proto složitější úlohy řeší lépe.'),
    (1, 'tf', 'Model odpovídá tak, že najde hotovou odpověď uloženou ve své paměti.', False,
     'Žádné hotové odpovědi uložené nemá. Odpověď skládá token po tokenu podle pravděpodobností, které se naučil.'),
    (1, 'mcq', 'Co se stane s textem, který se do kontextového okna nevejde?', ['Model ho nevidí – musí se zkrátit', 'Model si ho uloží a přečte později', 'Model jen trochu zpomalí, ale přečte ho', 'Text se automaticky přeloží do angličtiny'],
     'Co je mimo okno, pro model neexistuje. Aplikace proto text zkracují, shrnují (kompaktace) nebo vybírají jen důležité části (RAG).'),
    (1, 'tf', 'Dva texty se stejným významem můžou mít podobné embeddingy, i když nemají ani jedno slovo společné.', True,
     'Embedding zachycuje význam, ne konkrétní slova. „Pes běží parkem“ a „a dog running in a park“ míří podobně.'),
    (1, 'mcq', 'Proč hledání slov (Ctrl+F) nenajde ve videu kočku?', ['Ve videu nejsou slova, jen obraz', 'Slovo kočka má ve videu jiný pravopis', 'Video je na hledání příliš dlouhé', 'Ctrl+F na mobilu vůbec nefunguje'],
     'Ctrl+F hledá shodu znaků. Obraz žádné znaky nemá – proto je potřeba převést obraz i text na vektory a porovnat význam.'),
    (1, 'tf', 'Hledání podle významu ve hře fungovalo i s českými dotazy.', True,
     'Model SigLIP 2 se učil na mnoha jazycích, takže české i anglické dotazy míří do stejného prostoru jako snímky. Anglicky bývá o něco přesnější.'),
    (1, 'mcq', 'Proč model někdy sebejistě tvrdí nepravdu?', ['Vybírá pravděpodobný text, ne pravdu', 'Lže schválně, aby nás zmátl a otestoval', 'Má poškozený procesor nebo paměť', 'Někdo ho naprogramoval, aby se pletl'],
     'Model se učil, jaký text bývá pravděpodobný. Věta může znít přesvědčivě a přitom být špatně – tomu se říká halucinace.'),
    (1, 'mcq', 'Proč byl radar rychlejší než ruční procházení archivu?', ['Počítač porovná tisíce vektorů naráz', 'Snímky v radaru byly menší a rychlejší', 'Archiv obsahoval jen staré záběry', 'Radar znal všechny odpovědi předem'],
     'Porovnat vektor dotazu s 11 000 vektory snímků je pro počítač pár milisekund. Člověk by ty snímky procházel hodiny.'),
    # --- střední ---------------------------------------------------------------------------
    (2, 'mcq', 'Proč model špatně spočítá písmena „r“ ve slově „strawberry“?', ['Nevidí písmena, ale tokeny', 'Neumí dobře anglicky', 'Má na to málo paměti', 'Je to záměrná chyba výrobce'],
     'Slovo vidí jako dva nebo tři tokeny, ne jako řadu písmen. Počítat písmena uvnitř tokenu je pro něj jako počítat písmena ve slově, které jste nikdy neviděli napsané.'),
    (2, 'mcq', 'Model dává: „kočka“ 60 %, „pes“ 30 %, „auto“ 10 %. Co napíše při teplotě 0?', ['Vždy „kočka“', 'Náhodně kterékoli z nich', 'Nejčastěji „pes“', 'Nenapíše nic'],
     'Teplota 0 = vždy nejpravděpodobnější token, tady „kočka“.'),
    (2, 'mcq', 'Stejný model („kočka“ 60 %, „pes“ 30 %, „auto“ 10 %) s vysokou teplotou:', ['Častěji napíše i „pes“ nebo „auto“', 'Napíše vždy jen „kočka“, nic jiného', 'Nikdy nenapíše „kočka“, je moc častá', 'Napíše všechna tři slova za sebou'],
     'Vysoká teplota rozdíly mezi pravděpodobnostmi vyrovná, takže méně pravděpodobné tokeny vyhrávají častěji.'),
    (2, 'mcq', 'Jaká je kosinová podobnost dvou vektorů, které míří stejným směrem?', ['1', '0', '−1', '100'],
     'Kosinus úhlu 0° je 1 – největší možná podobnost.'),
    (2, 'mcq', 'Jaká je kosinová podobnost dvou kolmých vektorů?', ['0', '1', '−1', '0,5'],
     'Kosinus 90° je 0: vektory spolu „nemají nic společného“.'),
    (2, 'tf', 'Větší kontextové okno znamená, že model vidí víc textu najednou – ale zpracování stojí víc výpočtů.', True,
     'Každý token v okně se při odpovědi zpracovává, takže delší kontext je pomalejší a dražší.'),
    (2, 'mcq', 'Proč se dokumenty pro RAG dělí na menší kousky?', ['Aby se vložilo jen to, co souvisí', 'Aby byl text pro model přehlednější', 'Protože model neumí číst dlouhá slova', 'Kvůli autorským právům k dokumentům'],
     'Celý dokument by se do okna nevešel nebo by byl drahý. Hledání podle významu vybere jen kousky, které s otázkou souvisí.'),
    (2, 'mcq', 'Seriál měl 6,5 hodiny, tedy asi 12 000 snímků. Proč je modelu nedáme všechny najednou?', ['Nevejdou se do kontextového okna', 'Model neumí číst obrázky, jen text', 'Licence seriálu to výslovně zakazuje', 'Snímky jsou moc malé a černobílé'],
     'Každý obrázek v kontextu stojí stovky tokenů. 12 000 snímků by bylo miliony tokenů – proto nejdřív hledáme (RAG) a modelu dáme jen pár nejlepších.'),
    (2, 'tf', 'SigLIP převádí obrázky i texty do stejného vektorového prostoru.', True,
     'Má dvě části – na obrázky a na text – trénované tak, aby obrázek a jeho popis skončily blízko sebe. Proto jde hledat obraz textem.'),
    (2, 'mcq', 'Co je halucinace jazykového modelu?', ['Sebejistě podaná vymyšlená informace', 'Výpadek připojení mezi aplikací a serverem', 'Příliš pomalá odpověď', 'Obrázek, který vytvořila umělá inteligence'],
     'Model vytvoří pravděpodobně znějící, ale nepravdivé tvrzení – třeba neexistující citaci nebo zdroj.'),
    (2, 'mcq', 'Co nejlépe sníží riziko halucinace, když se ptáte na fakta z dokumentu?', ['Dát do kontextu části dokumentu', 'Zvýšit teplotu, aby model víc přemýšlel', 'Psát otázku celou velkými písmeny', 'Ptát se co nejkratší větou bez slovesa'],
     'Když má model přímo v kontextu podklady (RAG), opírá se o ně místo o „vzpomínky“ z učení. Odpověď se pak dá i ověřit.'),
    (2, 'mcq', 'Proč se odpověď v chatu objevuje postupně?', ['Každý token vzniká až podle předchozích', 'Je to jen animace pro efekt', 'Kvůli pomalému internetu', 'Server ji posílá po písmenech kvůli bezpečnosti'],
     'Další token závisí na všech předchozích, takže odpověď opravdu vzniká krok za krokem – aplikace ji jen hned ukazuje.'),
    (2, 'tf', 'Při každé nové odpovědi model znovu zpracovává celou konverzaci v kontextu.', True,
     'Model nemá paměť mezi odpověďmi. Konverzace se mu pokaždé předá celá (aplikace si mezivýpočty umí uložit, aby to bylo levnější).'),
    (2, 'mcq', 'Proč může model v dlouhé konverzaci „zapomenout“ začátek?', ['Nevešel se do okna, nebo se shrnul', 'Model se po dlouhé konverzaci unaví', 'Začátek se po minutě automaticky smaže', 'Model čte vždy jen poslední větu'],
     'Když konverzace přeroste kontextové okno, starší část se buď useknul, nebo shrne – a s ní detaily.'),
    (2, 'mcq', 'Klasický příklad starších modelů: vektor „král“ − „muž“ + „žena“ je nejblíž slovu…', ['královna', 'princezna', 'hrad', 'muž'],
     'Rozdíl „muž → žena“ je ve vektorovém prostoru zhruba stejný směr jako „král → královna“. Význam se dá počítat jako vektory.'),
    (2, 'mcq', 'Radar vrací špatné záběry. Co nejspíš pomůže?', ['Popsat konkrétně, co je vidět', 'Napsat jen jedno klíčové slovo', 'Psát celý dotaz velkými písmeny', 'Zopakovat stejný dotaz ještě jednou'],
     'Model porovnává popis s obrazem. Konkrétní předměty, barvy, místo a akce („muž v hnědé bundě na pláži u mola“) míří přesněji.'),
    (2, 'mcq', 'Proč se za text v češtině u placených AI platí víc než za stejný text v angličtině?', ['Stejný obsah má víc tokenů', 'Čeština má dražší licenci u výrobce', 'Text se nejdřív překládá do angličtiny', 'Česká slova jsou kratší'],
     'Platí se za tokeny. Česky vyjde stejná myšlenka na víc tokenů, takže je dražší a do okna se jí vejde méně.'),
    (2, 'tf', 'Model, který se učil předpovídat další token, se tím naučil i (nedokonale) fakta o světě.', True,
     'Aby dobře odhadl další slovo ve větě „Hlavní město Francie je…“, musí „vědět“ Paříž. Znalosti jsou vedlejší produkt učení – a mají mezery.'),
    # --- těžké -----------------------------------------------------------------------------
    (3, 'mcq', 'Proč se dvě odpovědi na stejný dotaz při teplotě 0,8 liší?', ['Token se losuje a rozdíly se nabalují', 'Model se mezi odpověďmi trochu přeučil', 'Server má pokaždé jinak nastavené hodiny', 'Druhá odpověď je vždy kratší'],
     'V každém kroku se losuje. Jakmile se v jednom kroku vybere jiný token, všechny další se počítají z jiného začátku – odpovědi se rozcházejí.'),
    (3, 'mcq', 'Okno má 200 000 tokenů. Kolik zhruba stran českého textu se vejde?', ['Stovky stran', 'Asi pět stran', 'Desítky tisíc stran', 'Celá knihovna'],
     'Stránka (1 800 znaků) je česky zhruba 600 tokenů, takže 200 000 tokenů je kolem 300 stran.'),
    (3, 'mcq', 'Proč hledání podle významu často selže u dotazu „auto, které NENÍ červené“?', ['Zápor se do vektoru promítne slabě', 'Model neumí česky, jen anglicky', 'Červenou barvu nejde popsat vektorem', 'Kvůli kompresi snímků do formátu WebP'],
     'Vektor dotazu zachytí hlavně „auto“ a „červené“ – a najde právě červená auta. Zápory a počty jsou pro embeddingy těžké.'),
    (3, 'mcq', 'Proč se embeddingy porovnávají úhlem (kosinem), ne délkou?', ['Význam nese směr, ne délka', 'Kosinus se rychleji píše do programu', 'Délka vektoru je vždy nula', 'Kvůli zaokrouhlování desetinných čísel'],
     'Délka vektoru závisí spíš na tom, jak „silný“ nebo dlouhý je vstup. O významu rozhoduje směr – proto se vektory normalizují a měří se úhel.'),
    (3, 'mcq', 'Proč je kompaktace lepší než prosté useknutí začátku konverzace?', ['Shrnutí si drží podstatné informace', 'Shrnutí je rychlejší než useknutí', 'Shrnutí je přesnější než původní text', 'Shrnutí nestojí vůbec žádné tokeny'],
     'Useknutý začátek je pryč celý. Shrnutí si drží hlavní fakta a rozhodnutí – ztratí jen detaily, a samo stojí nějaké tokeny.'),
    (3, 'tf', 'Úvaha, kterou model napíše při „přemýšlení“, zabírá místo v kontextovém okně a platí se.', True,
     'Přemýšlení jsou obyčejné tokeny – zabírají místo v okně a počítají se do ceny. Proto se u jednoduchých úloh vyplatí přemýšlení omezit.'),
    (3, 'mcq', 'Proč musí dotaz i dokumenty v RAGu zpracovat stejný embeddingový model?', ['Jinak vektory nejdou porovnat', 'Kvůli licenčním podmínkám modelů', 'Jinak se dokumenty nevejdou do okna', 'Jen kvůli rychlosti, jinak to nevadí'],
     'Každý model má vlastní „mapu významů“. Vektory dvou různých modelů nejde porovnat, i kdyby měly stejný počet čísel.'),
    (3, 'mcq', 'Model s teplotou 0 odpovídá pokaždé stejně – a přesto špatně. Proč?', ['Teplota mění náhodu, ne znalosti', 'Teplota 0 model úplně vypne', 'Při teplotě 0 model nepoužívá tokeny', 'Zmenšilo se mu kontextové okno na nulu'],
     'Teplota jen rozhoduje, jak se z pravděpodobností vybírá. Když má nejpravděpodobnější pokračování chybu, teplota 0 ji zopakuje pokaždé.'),
    (3, 'tf', 'Z embeddingu jde vždy přesně zrekonstruovat původní text.', False,
     'Embedding stlačí text do stovek čísel podle významu – přesné znění se většinou ztratí. Dva různé texty můžou mít skoro stejný vektor.'),
    (3, 'mcq', 'Konverzace má 8 000 tokenů a okno 8 192. Proč může odpověď skončit uprostřed věty?', ['Na odpověď zbývá asi 190 tokenů', 'Model se z dlouhé konverzace unavil', 'Uživatel přestal psát a model čeká', 'Serveru vypršel čas na odpověď'],
     'Odpověď se musí vejít do stejného okna jako konverzace. Když místo dojde, model psát přestane.'),
    (3, 'mcq', 'Proč RAG nezaručí, že odpověď bude pravdivá?', ['Hledání může najít špatné podklady', 'RAG při hledání model úplně vypne', 'Podklady jsou vždy zastaralé a neplatné', 'RAG funguje jen s obrázky, ne s textem'],
     'Hledání může vrátit nesouvisející kousky a model se v nich může splést. RAG chyby zmenší, ale kontrola zdrojů zůstává na nás.'),
    (3, 'tf', 'Slovo se rozdělí na tokeny vždy stejně, ať stojí kdekoli ve větě.', False,
     'Mezera před slovem nebo velké písmeno na začátku věty dají jiné tokeny: „ kočka“, „kočka“ a „Kočka“ můžou být pro model různé kousky.'),
    (3, 'mcq', 'Radar u slabého dotazu vracel černé snímky. Proč tyhle „prázdné“ snímky vyhrávaly?', ['Jsou průměrně blízko skoro všemu', 'Černá barva má ze všech největší vektor', 'Model má rád tmavé a tajemné scény', 'Byly v seriálu nejčastějším záběrem'],
     'Snímek bez obsahu nemíří nikam výrazně, a tak je „trochu podobný“ všemu. Když dotaz nic konkrétního nenajde, vyhraje takový průměr – proto jsme je z hledání vyřadili.'),
    (3, 'mcq', 'Proč se ve hře hledalo ve snímcích každé 2 sekundy, ne v každém snímku videa (25 za sekundu)?', ['Sousední snímky jsou skoro stejné', 'Model neumí zpracovat víc snímků', 'Video má jen jeden snímek za 2 sekundy', 'Kvůli autorským právům k seriálu'],
     'Za 2 sekundy se scéna skoro nezmění. Padesátkrát víc vektorů by stálo výpočet a paměť, a hledání by bylo stejně dobré.'),
    (3, 'mcq', 'Co znamená, že model je „autoregresivní“?', ['Každý token navazuje na předchozí', 'Sám se opravuje bez pomoci lidí', 'Učí se během konverzace s vámi', 'Umí jen opakovat to, co dostal na vstup'],
     'Výstup se vrací jako vstup: každý nově napsaný token se přidá do kontextu a z celého kontextu se počítá další.'),
    (3, 'mcq', 'Proč je těžké zjistit, „proč“ model odpověděl zrovna takhle?', ['Vzniká z miliard čísel najednou', 'Výrobce to podle zákona musí tajit', 'Model si své důvody hned maže', 'Odpovědi ve skutečnosti vybírá člověk'],
     'Rozhodnutí není v pravidlech, která by šlo přečíst, ale ve spolupráci miliard naučených čísel. I mezikroky při přemýšlení jsou jen další text, ne přesný záznam výpočtu.'),
    # --- doplněno 2026-12-03 (oprava radaru: lehké a střední) ------------------------------
    (1, 'mcq', 'Kolik dalších tokenů model vybere v jednom kroku?', ['Jeden', 'Celou větu najednou', 'Vždy deset', 'Celý odstavec'],
     'Model vždy vybere jeden token, přidá ho k textu a počítá znovu. Proto odpověď „roste“ před očima.'),
    (1, 'tf', 'Při vysoké teplotě model píše kreativněji, ale snáz napíše nesmysl.', True,
     'Vysoká teplota dává šanci i málo pravděpodobným tokenům – text je pestřejší, ale častěji ujede.'),
    (1, 'mcq', 'Co se stane, když se zeptáte modelu dvakrát stejně při teplotě 0?', ['Odpoví skoro stejně', 'Odpoví pokaždé úplně jinak', 'Odmítne odpovědět', 'Odpoví jen jedním slovem'],
     'Bez losování vyhrává vždy nejpravděpodobnější token, takže odpovědi vycházejí (skoro) stejné.'),
    (1, 'mcq', 'Co patří do kontextového okna?', ['Celá konverzace i přiložené texty', 'Jen poslední otázka', 'Jen jméno uživatele', 'Celý internet'],
     'Model vidí zadání, všechny dosavadní zprávy a přiložené texty – dokud se vejdou do okna.'),
    (1, 'tf', 'Embedding je seznam čísel.', True,
     'Embedding (vektor) je řada stovek čísel. Model SigLIP ve hře jich používal 768.'),
    (1, 'mcq', 'Co měl radar ve hře uložené ke každému snímku seriálu?', ['Vektor jeho významu', 'Jeho popis od člověka', 'Titulky ze zvuku', 'Jméno herce'],
     'Ke každému snímku se předem spočítal vektor. Váš dotaz se převedl na vektor a porovnal se se všemi.'),
    (1, 'mcq', 'Jak dlouho trvalo radaru projít tisíce snímků?', ['Zlomek sekundy', 'Hodinu', 'Celou kapitolu', 'Den'],
     'Porovnat jeden vektor s 11 000 jinými je pro počítač pár milisekund. Nejdéle trvá převést váš text na vektor.'),
    (1, 'tf', 'Radar ve hře poslal váš dotaz do ChatGPT.', False,
     'Model běžel přímo na učitelově notebooku. Nic se neposílalo jinam.'),
    (1, 'mcq', 'Proč je dobré popsat scénu konkrétně (barvy, předměty, místo)?', ['Vektor dotazu pak míří přesněji', 'Radar čte rychleji dlouhé texty', 'Krátký dotaz radar odmítne', 'Kvůli pravopisu'],
     'Čím konkrétněji popíšete, co je vidět, tím blíž je vektor dotazu ke správnému snímku.'),
    (1, 'tf', 'Tokenizér dělí text stejně, jak se dělí slova na slabiky.', False,
     'Tokeny nejsou slabiky. Tokenizér se naučil, které kousky textu jsou časté – „Matfyzu“ rozdělí na „Mat“, „fy“, „zu“.'),
    (1, 'mcq', 'Co dělá kompaktace se starší částí konverzace?', ['Nahradí ji kratším shrnutím', 'Přeloží ji do angličtiny', 'Pošle ji na e-mail', 'Zvýší jí teplotu'],
     'Když se okno plní, starší zprávy se shrnou. Shrnutí je kratší – a něco se při tom ztratí.'),
    (1, 'mcq', 'Kam se při psaní odpovědi ukládají „myšlenky“ modelu?', ['Do kontextu jako další tokeny', 'Na pevný disk serveru', 'Nikam, model nepřemýšlí', 'Do zvláštní paměti na zítra'],
     'Přemýšlení jsou obyčejné tokeny v kontextu – model je vidí při psaní dalšího slova.'),
    (1, 'tf', 'Dva obrázky téže scény mají podobné vektory.', True,
     'Podobný obsah = podobný směr vektoru. Proto radar vracel sousední snímky téže scény.'),
    (1, 'mcq', 'Co znamená, že model „halucinuje“?', ['Vymýšlí si, ale zní přesvědčivě', 'Ukazuje barevné obrázky', 'Odpovídá velmi pomalu', 'Přestal reagovat'],
     'Halucinace je sebejistě podaná nepravda – třeba vymyšlený zdroj nebo citace.'),
    (1, 'mcq', 'Co je potřeba, aby šlo hledat obrázky textem?', ['Model, který dá textu i obrázku vektor', 'Titulky ke každému obrázku', 'Ruční popis každého snímku', 'Barevná televize'],
     'SigLIP má část na text a část na obrázky a obě míří do stejného prostoru – proto se dají porovnat.'),
    (1, 'tf', 'Archiv ve hře uměl hledat podle významu.', False,
     'Archiv byl jen ruční procházení dílů. Hledat podle významu uměl radar.'),
    (2, 'mcq', 'Proč se odpověď stejného modelu na stejnou otázku může lišit?', ['Další token se losuje', 'Model se mezitím učí', 'Internet je pomalejší', 'Mění se mu tokenizér'],
     'Při teplotě nad nulou se každý token losuje podle pravděpodobností – a jiný token změní i všechny další.'),
    (2, 'mcq', 'Vektory „pes“ a „štěně“ mají kosinovou podobnost nejspíš…', ['blízko 1', 'přesně 0', 'blízko −1', 'větší než 100'],
     'Podobný význam – skoro stejný směr – kosinus blízko 1.'),
    (2, 'tf', 'Čím víc tokenů je v kontextovém okně, tím dráž a déle model odpovídá.', True,
     'Každý token v kontextu se musí zpracovat, takže dlouhá konverzace je pomalejší a dražší.'),
    (2, 'mcq', 'Model zapomněl, že máte alergii na ořechy. Co se nejspíš stalo?', ['Informace vypadla z okna nebo ze shrnutí', 'Model nevěří alergiím', 'Tokenizér slovo smazal', 'Teplota byla moc nízká'],
     'Model ví jen to, co je v kontextu. Když se fakt nevešel do okna nebo do shrnutí, model o něm neví.'),
    (2, 'mcq', 'Proč radar našel scénu i na český dotaz, i když seriál je anglický?', ['Hledal v obraze, ne v řeči', 'Seriál měl české titulky', 'Dotaz se nejdřív přeložil', 'Náhodou'],
     'Radar porovnával váš text s obrazem, ne se zvukem. Model rozumí češtině i angličtině, takže na jazyku seriálu nezáleží.'),
    (2, 'mcq', 'Na co je radar (embedding obrázků) slabý?', ['Na počítání a zápory', 'Na barvy', 'Na místa', 'Na předměty'],
     'Vektor zachytí, co ve scéně je, ale „pět lidí“ nebo „bez auta“ rozliší špatně. Na to se musíte podívat sami.'),
    (2, 'tf', 'RAG funguje i bez embeddingů – stačí hledat přesná slova.', True,
     'RAG znamená jen „najdi podklady a z nich odpověz“. Hledat jde i podle slov, embeddingy ale najdou i to, co je řečeno jinak.'),
    (2, 'mcq', 'Kolik čísel měl vektor jednoho snímku ve hře?', ['768', '3', '12', '1 000 000'],
     'SigLIP 2 base popisuje každý obrázek i text 768 čísly.'),
    (2, 'mcq', 'Proč se pro hru spočítaly vektory snímků předem, a ne až při hledání?', ['Při hledání se pak počítá jen dotaz', 'Bez toho by snímky nešly vidět', 'Kvůli autorským právům', 'Aby byly snímky barevné'],
     'Převést 11 000 snímků na vektory trvá desítky minut. Předem se to udělá jednou, při hledání stačí převést váš krátký text.'),
    (2, 'tf', 'Když model píše „Myslím, že…“, opravdu něco cítí.', False,
     'Model napíše, co je pravděpodobné. Věta „myslím, že“ je jen pravděpodobný text, ne důkaz pocitů.'),
    (2, 'mcq', 'Co se stane s tokeny, když je text v emoji nebo vzácném jazyce?', ['Rozpadne se na víc tokenů', 'Zmizí z textu', 'Změní se v obrázek', 'Spojí se do jednoho tokenu'],
     'Vzácné znaky tokenizér nezná jako celek, rozloží je na menší kousky – klidně i jeden znak na dva tokeny.'),
    (2, 'mcq', 'Proč by se celý seriál nevešel modelu „do hlavy“ najednou?', ['Bylo by to přes milion tokenů', 'Model neumí anglicky', 'Videa jsou moc barevná', 'Seriál je zakázaný'],
     '11 000 snímků po zhruba sto tokenech je přes milion tokenů – víc, než se vejde do okna. Proto se nejdřív hledá.'),
    (2, 'tf', 'Teplota mění, co model ví.', False,
     'Teplota mění jen to, jak se vybírá z pravděpodobností. Znalosti modelu zůstávají stejné.'),
    (2, 'mcq', 'Co pomůže modelu u složité slovní úlohy?', ['Nechat ho psát postup krok za krokem', 'Zakázat mu mezikroky', 'Zvýšit teplotu na maximum', 'Napsat zadání velkými písmeny'],
     'Mezikroky jsou tokeny, o které se další tokeny opírají – jako výpočet na papíře.'),
    # --- doplněno 2026-12-03 (Knight's March na konci: víc otázek a víc typů) -------------------
    (1, 'mcq', 'Který model ve hře hledal ve videu podle popisu?', ['SigLIP 2', 'GPT-4o', 'Whisper', 'ChatGPT'],
     'SigLIP 2 umí převést obrázek i text na vektor ve stejném prostoru – proto šlo hledat snímky popisem.'),
    (1, 'tf', 'Jazykový model musí být připojený k internetu, aby mohl odpovídat.', False,
     'Model je soubor naučených čísel a odpovídá i bez internetu. Internet potřebuje jen tehdy, když má něco vyhledat.'),
    (1, 'mcq', 'Co je prompt?', ['Zadání pro model', 'Odpověď, kterou model napíše', 'Zvláštní druh tokenu', 'Část grafické karty'],
     'Prompt je text, kterým modelu zadáváte úkol. Model ho čte jako začátek kontextu.'),
    (1, 'tf', 'Přesnější a podrobnější zadání obvykle vede k lepší odpovědi.', True,
     'Čím víc model ví, co chcete, tím méně musí hádat. Pomůže cíl, kontext, příklad i forma odpovědi.'),
    (1, 'mcq', 'Proč se mu říká „velký“ jazykový model?', ['Má miliardy naučených čísel', 'Zabírá celou velkou serverovnu', 'Umí psát jen velkými písmeny', 'Mluví hlasitěji než ostatní modely'],
     'Velký kvůli počtu parametrů – naučených čísel. Malý model z přednášky jich měl 1,7 miliardy, velké modely stovky miliard.'),
    (1, 'tf', 'Během konverzace se model učí a mění svá naučená čísla.', False,
     'Parametry se při konverzaci nemění. Co „ví“ o vás, je jen v kontextu – a ten po konverzaci zmizí.'),
    (1, 'mcq', 'Co dělá tokenizér?', ['Rozseká text na tokeny', 'Vymýšlí odpovědi', 'Kreslí obrázky', 'Ukládá staré konverzace'],
     'Tokenizér převede text na tokeny (a ty na čísla), se kterými model počítá. Model sám vidí jen ta čísla.'),
    (1, 'tf', 'Jedno emoji může zabrat víc než jeden token.', True,
     'Na slajdu s tokeny zabrala kočička 🐱 dva tokeny – tokenizér ji rozložil na menší kousky.'),
    (1, 'mcq', 'Chcete od modelu kreativnější odpověď. Co změníte?', ['Zvýším teplotu', 'Zmenším okno', 'Smažu tokenizér', 'Vypnu embeddingy'],
     'Vyšší teplota dá šanci i méně pravděpodobným slovům – odpovědi jsou pestřejší (a občas ujedou).'),
    (1, 'tf', 'Kosinová podobnost dvou vektorů může být záporná.', True,
     'Když vektory míří opačně, kosinus je záporný – až −1 pro úplně opačný směr.'),
    (2, 'mcq', 'Co je „index“ při hledání podle významu?', ['Předem spočítané vektory dokumentů', 'Seznam slov, která se při hledání nesmí použít', 'Obsah na konci knihy', 'Číslo stránky'],
     'Index jsou vektory všeho, v čem se hledá, spočítané dopředu. Při hledání se pak počítá jen vektor dotazu.'),
    (2, 'mcq', 'Co je „chunk“ v RAGu?', ['Hledaný kousek dokumentu', 'Chyba, kterou model udělá při psaní', 'Druh grafické karty', 'Zvláštní emoji'],
     'Dokumenty se dělí na kousky (chunky), aby se do kontextu vložilo jen to, co s otázkou souvisí.'),
    (2, 'tf', 'Radar ve hře porovnával dotaz jen s několika náhodnými snímky, aby byl rychlý.', False,
     'Porovnával se všemi 11 000 snímky – i to stihne za zlomek sekundy. Obří systémy s miliony dokumentů používají přibližné indexy.'),
    (2, 'mcq', 'Co je systémový prompt?', ['Skryté pokyny od aplikace', 'Heslo, kterým se přihlásíte do počítače', 'Chybová hláška systému', 'Seznam všech tokenů'],
     'Aplikace modelu před vaší zprávou vloží pokyny (jak se chovat, co nesmí). Model je čte jako text v kontextu.'),
    (2, 'tf', 'Systémový prompt zabírá místo v kontextovém okně.', True,
     'Je to obyčejný text v kontextu, takže zabírá tokeny jako všechno ostatní.'),
    (2, 'mcq', 'Co model při odpovědi „vidí“?', ['Celou tuhle konverzaci', 'Jen vaši poslední zprávu', 'Vaši obrazovku a kameru', 'Všechny vaše minulé chaty a e-maily'],
     'Vidí celý kontext této konverzace – nic víc, pokud mu aplikace něco dalšího nevloží.'),
    (2, 'mcq', 'Model zná jen věci do data, kdy se učil. Co mu pomůže odpovědět o novinkách?', ['Vložit aktuální zdroj do kontextu', 'Zvýšit teplotu', 'Zeptat se dvakrát po sobě', 'Napsat kratší otázku'],
     'RAG: najít aktuální zdroj (třeba článek) a dát ho modelu do kontextu. Sám o novinkách neví.'),
    (2, 'tf', 'Model ví, jaké je dnes datum, i když mu ho nikdo neřekne.', False,
     'Datum zná, jen když mu ho aplikace vloží do kontextu. Jinak hádá podle toho, kdy se učil.'),
    (2, 'mcq', 'Co znamená, že model je multimodální?', ['Zvládá text, obraz i zvuk', 'Má najednou víc teplot', 'Běží na víc počítačích zároveň', 'Umí jen jeden jazyk'],
     'Multimodální model zpracuje víc druhů vstupu. SigLIP je jednoduchý příklad: rozumí textu i obrázkům.'),
    (2, 'tf', 'Embeddingy se dají použít i na hledání podobných obrázků nebo písniček.', True,
     'Vektor se dá spočítat skoro pro cokoli – obrázek, zvuk, text. Pak stačí hledat nejbližší vektory.'),
    (3, 'mcq', 'Proč model píše česky hůř než anglicky?', ['Učil se hlavně z anglických textů', 'Čeština nemá žádné tokeny', 'Českou diakritiku nejde zapsat do počítače', 'Češtinu neumí vůbec'],
     'Anglických textů je na internetu nejvíc. Česky se model naučil méně – a česká slova má rozsekaná na víc kousků.'),
    (3, 'tf', 'Dva různé modely můžou stejné slovo rozsekat na jiné tokeny.', True,
     'Každý model má vlastní tokenizér. Proto se tokeny nedají porovnávat mezi modely jedna k jedné.'),
    (3, 'mcq', 'Co se stane, když model při vysoké teplotě vybere hodně nepravděpodobný token?', ['Další tokeny na něj navážou', 'Model se hned zastaví a smaže text', 'Token se sám smaže', 'Nic, model ho přeskočí'],
     'Každý další token se počítá z dosavadního textu. Jeden divný token tak stáhne i ty další – proto při teplotě 2 vznikl nesmysl.'),
    (3, 'mcq', 'Proč šlo radar ovládat česky, i když se model učil hlavně s anglickými popisy?', ['Textová část se učila mnoho jazyků', 'Hra vše tajně překládala', 'Snímky měly české titulky', 'Čeština má stejné tokeny jako angličtina'],
     'SigLIP 2 má vícejazyčnou textovou část: české i anglické věty o téže věci míří podobným směrem.'),
    (3, 'tf', 'Když dáte modelu do kontextu podklady, nemůže si už nic vymyslet.', False,
     'Podklady halucinace výrazně omezí, ale model se v nich může splést nebo je špatně shrnout. Kontrola zůstává na vás.'),
    (3, 'mcq', 'Proč se ve velkých vyhledávačích nepočítá podobnost dotazu úplně se vším?', ['Dokumentů jsou miliardy', 'Bylo by to nepřesné', 'Zakazuje to zákon o ochraně dat', 'Vektory jsou tajné'],
     'Pro 11 000 snímků stačí porovnat vše. Pro miliardy dokumentů se používají přibližné indexy, které hledají jen v nadějných oblastech prostoru.'),
    (3, 'tf', 'Kompaktaci konverzace dělá obvykle opět jazykový model.', True,
     'Shrnutí staré části konverzace napíše zase model – proto se při kompaktaci může ztratit i něco důležitého.'),
    (3, 'mcq', 'Model vám dá zdroj, který neexistuje. Jak se tomu říká?', ['Halucinace', 'Kompaktace', 'Tokenizace', 'Teplota'],
     'Vymyšlený zdroj nebo citace je typická halucinace: zní věrohodně, protože je to pravděpodobný text.'),
    (2, 'num', 'Kolik čísel měl vektor jednoho snímku ve hře?', (768, 0, ''),
     'SigLIP 2 base popisuje obrázek i text 768 čísly.'),
    (1, 'num', 'Kolik dílů seriálu jste měli v archivu?', (96, 0, ''),
     '92 dílů (dva rozdělené na dvě části) a dvě sady out-takes – dohromady 96 záznamů.'),
    (1, 'num', 'Jaká je kosinová podobnost dvou vektorů, které míří úplně stejně?', (1, 0, ''),
     'Úhel 0°, kosinus 1 – nejpodobnější, jak to jde.'),
    (1, 'num', 'Pálka a míček stojí dohromady 110 Kč. Pálka je o 100 Kč dražší než míček. Kolik stojí míček?', (5, 0, 'Kč'),
     'Míček x, pálka x + 100: x + x + 100 = 110, takže x = 5 Kč. Kdo odpoví hned, často řekne 10.'),
    (2, 'num', 'Kolik tokenů má pro GPT-4o věta „The cat sat on the mat“?', (6, 0, ''),
     'Šest: The, cat, sat, on, the, mat. Česká „Kočka sedí na rohožce“ jich má devět.'),
    (2, 'num', 'Kolik tokenů má pro GPT-4o věta „Kočka sedí na rohožce“?', (9, 0, ''),
     'Devět – česká slova se sekají na víc kousků: Ko|čka sed|í na ro|ho|ž|ce.'),
    (1, 'num', 'Na kolik slov bylo okno v chatu na mobilu?', (25, 0, ''),
     'Okno mělo 25 slov – když jste napsali víc, vaše jméno z něj vypadlo a model ho „zapomněl“.'),
    (1, 'num', 'Po kolika sekundách jsme ze seriálu brali snímek do hledání?', (2, 0, 's'),
     'Snímek každé 2 sekundy – za tu dobu se scéna skoro nezmění a radar stačí porovnat s 11 000 snímky.'),
    (2, 'sort', 'Seřaďte kroky RAGu od prvního:', ['Rozsekat dokumenty na kousky', 'Spočítat vektory kousků', 'Převést dotaz na vektor', 'Najít nejbližší kousky', 'Vložit je do kontextu a odpovědět'],
     'Nejdřív se připraví index (kousky a jejich vektory), pak se hledá podle vektoru dotazu a nalezené kousky jdou do kontextu.'),
    (1, 'sort', 'Seřaďte, co dělá model, když píše odpověď:', ['Přečte celý kontext', 'Spočítá pravděpodobnosti dalšího tokenu', 'Vybere jeden token', 'Přidá ho a pokračuje znovu'],
     'Tohle se opakuje pro každý token odpovědi – znovu a znovu.'),
    (1, 'sort', 'Seřaďte teploty od nejnudnějších po nejbláznivější odpovědi:', ['0', '0,7', '1,2', '2'],
     'Čím vyšší teplota, tím víc náhody: od pořád stejné věty až po nesmysly s cizími znaky.'),
    (2, 'sort', 'Seřaďte kosinové podobnosti od nejpodobnějšího směru:', ['1', '0,5', '0', '−1'],
     '1 = stejný směr, 0 = kolmo, −1 = úplně opačně.'),
    (1, 'pairs', 'Spojte pojem s tím, co znamená:', [('Token', 'Kousek textu'), ('Embedding', 'Vektor významu'), ('Teplota', 'Kolik náhody'), ('Kontextové okno', 'Co model vidí najednou'), ('Kompaktace', 'Shrnutí staré konverzace')],
     'Pět pojmů z přednášky – a všechno, co model dělá, se dá popsat jimi.'),
    (1, 'pairs', 'Spojte nástroj ze hry s tím, jak hledá:', [('Radar', 'Podle významu'), ('Archiv', 'Ručně díl po dílu'), ('Ctrl+F', 'Přesná slova')],
     'Radar porovnával vektory, archiv jste procházeli sami a Ctrl+F by ve videu nenašlo nic – nejsou v něm slova.'),
    (2, 'pairs', 'Spojte teplotu s pokračováním věty „Dnes ráno jsem si k snídani dal…“, které k ní nejvíc sedí:', [('0', 'chleba s máslem a hrnek čaje.'), ('0,7', 'jogurt s ovocem a müsli.'), ('2', 'pečený čaj s pepřem a trochou zítřka.')],
     'Při nule pokaždé ta nejpravděpodobnější věta, při 0,7 rozumná a pestrá, při 2 se z ní stává poezie – nebo nesmysl.'),
    (2, 'pairs', 'Spojte kosinovou podobnost s úhlem mezi vektory:', [('1', '0°'), ('0', '90°'), ('−1', '180°')],
     'Kosinus úhlu: 0° → 1, 90° → 0, 180° → −1.'),
]

items = []
for n, (tier, kind, question, answer, explanation) in enumerate(Q, 1):
    kinds = {'tf': 'true-false', 'mcq': 'mcq-single', 'num': 'numeric-input', 'sort': 'sort-items', 'pairs': 'match-pairs'}
    item = {'id': uuid7(n), 'type': kinds[kind], 'question': question}
    if kind == 'tf':
        item['correctAnswer'] = answer
    elif kind == 'mcq':
        item['options'] = [{'id': f'{chr(97 + i)}', 'text': t} for i, t in enumerate(answer)]
        item['correctId'] = 'a'
    elif kind == 'num':
        value, tolerance, unit = answer
        item['correctAnswer'] = value
        if tolerance:
            item['tolerance'] = tolerance
        if unit:
            item['unit'] = unit
    elif kind == 'sort':
        item['items'] = [{'id': f's{i}', 'text': t} for i, t in enumerate(answer)]
        item['correctOrder'] = [f's{i}' for i in range(len(answer))]
    else:
        item['prompts'] = [{'id': f'p{i}', 'text': a} for i, (a, _) in enumerate(answer)]
        item['matches'] = [{'id': f'm{i}', 'text': b} for i, (_, b) in enumerate(answer)]
        item['pairs'] = {f'p{i}': f'm{i}' for i in range(len(answer))}
    item['explanation'] = explanation
    item['tags'] = [f'obtiznost-{tier}']
    items.append(item)

# The right option should not be the longest one again and again (APP-37).
longest = sum(1 for (t, k, q, a, e) in Q if k == 'mcq' and len(a[0]) == max(len(x) for x in a))
mcq = sum(1 for x in Q if x[1] == 'mcq')
print(f'{len(items)} questions ({sum(1 for x in Q if x[0] == 1)} easy, {sum(1 for x in Q if x[0] == 2)} medium, {sum(1 for x in Q if x[0] == 3)} hard); the right option is the longest in {longest} of {mcq}')

out = {
    'version': '1.0',
    'meta': {
        'id': uuid7(0),
        'language': 'cs',
        'title': 'AI pod kapotou – šifry centrály',
        'description': 'Otázky k semináři AI pod kapotou: tokeny, další token, teplota, kontextové okno, kompaktace, přemýšlení, embeddingy, podobnost, hledání podle významu a RAG. Šifry ve hře Operace 2007.',
        'createdAt': '2026-12-02T18:00:00Z',
        'updatedAt': '2026-12-02T18:00:00Z',
        'tags': ['AI', 'jazykové modely', 'embeddingy', 'RAG'],
    },
    'items': items,
}
path = os.path.join(os.path.dirname(__file__), '..', 'sets', 'sifry', 'index.json')
os.makedirs(os.path.dirname(path), exist_ok=True)
with open(path, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print(os.path.normpath(path))
