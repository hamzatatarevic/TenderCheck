# TenderCheck · kako pokazati aplikaciju

Otvori http://127.0.0.1:3215/index-bih.html. Odaberi općinu pa Dodjele i firme. Za ponovljiv demo odaberi sačuvani uzorak Stari Grad i u filter učitanih rezultata upiši Berlijeta. Klikni naziv dobavljača ispod dodjele. Profil prikazuje sve pronađene lotove tog dobavljača, uključujući druge općine i ranije godine. Klikni Nazad na dodjele za povratak na isti filter.

## Redoslijed za objašnjenje koda

| Datoteka | Šta pokazati |
|---|---|
| public/index-bih.html | HTML određuje sadržaj, navigaciju, kartu, profil i obrasce. |
| styles/tailwind.css | Tailwind direktive i izgled linkova na firme. npm run styles generiše public/tailwind.css. |
| public/companies.css, public/unified.css | Dodatni ručno pisani stilovi i mobilni raspored. |
| public/novac.js | JavaScript crta kartu i traži stranice rezultata za odabranu općinu. |
| public/js/awards.js | Prikazuje dodjele, detalje, rangiranje i signale rizika. |
| public/js/navigation.js | Link prenosi službeni ID firme, npr. #firma/r51202. Čuva prethodni prikaz. |
| public/companies.js | Pretražuje registar, traži profil i računa zbir, grafikone i signale. |
| public/review.js | Učitavanje PDF-a i ručna potvrda zahtjeva u TenderChecku. |
| app/api/bih/route.ts | Next.js ruta za javne dodjele i povezivanje dobavljača preko lota i grupe. |
| app/api/companies/route.ts | Next.js ruta za lokalnu pretragu i pokretanje dohvata na zahtjev. |
| lib/companies.mjs | Provjerava službene veze, uklanja duple lotove i sprema profil. |
| lib/national.mjs, demo/national.mjs | SQLite tabele i uvoz u pozadini. |
| app/api/[...path]/route.ts, lib/analysis.mjs | API za dokumente, AI i provjera citata. |
| lib/store.mjs | Spremanje PDF analiza. PostgreSQL veza je u lib/postgres.mjs. |

## Kako objasniti iznose

Za samostalne ugovore sabiramo poznate vrijednosti u feningima samo ako je potvrđen jedan član jedne grupe i nije okvirni sporazum. Širi zbir obuhvata pune iznose svih pronađenih dodjela s poznatim iznosom. Udio firme u grupi i stvarne isplate ostaju nepoznati. Jedna ponuda ili ponavljanje istog naručioca kroz tri godine razlog su za dodatnu provjeru.

## Gdje su podaci

Supabase PostgreSQL čuva presjek registra, profile i PDF analize. SQLite i dalje služi za pozadinski uvoz, dio identifikacije i lokalnu kopiju. Privatne bilješke ostaju u localStorage po adresi i portu. AI analiza PDF-a je zaseban tok rada u istoj aplikaciji. Ne pripisujemo dokument javnoj dodjeli prema sličnom nazivu. Baze i ključevi nisu u ZIP-u.

Za pokretanje na Windowsu koristi Pokreni.cmd. Za QA koristi node demo/links.mjs nakon punjenja registra. Razvojni server pokreće npm run dev. Za novu produkcijsku verziju u PowerShellu postavi $env:TC_DIST='.next-cloud' i pokreni npm run build dok je lokalni server na tom portu ugašen.
