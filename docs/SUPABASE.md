# TenderCheck na Supabaseu

Pokreni Pokreni.cmd. Verzija za PostgreSQL koristi port 3215. Provjera načina rada je na /api/health, a stvarnu vezu provjeri pretragom firme ili učitavanjem liste analiza.

## Šta je gdje

U Supabase Table Editoru odaberi shemu tendercheck. Za provjeru putem SQL Editora koristi upit ispod. Pristup aplikacije ide putem servera, preko Session poolera na portu 5432 s provjerom certifikata. Shema je privatna. Ne izlaži pristupne podatke klijentskom kodu.

    select count(*) from tendercheck."AwardsBase";
    select count(*) from tendercheck.tenders;
    select count(*) from tendercheck.profiles;

- Nacionalne tabele su presjek SQLite baze u trenutku kopiranja. Uvoz novih e-Nabavki ostaje na računaru. Nema stalne replikacije.
- Pretraga firmi čita PostgreSQL. Lokalna baza se još koristi za identitete dobavljača, veze, napredak uvoza i dio rada s kartom.
- Novi profili se spremaju u PostgreSQL i lokalnu memoriju na disku. Analize tendera nakon prelaska pišu se u PostgreSQL. Privatne bilješke i fotografije ostaju u pregledniku na originalnom portu.
- Povratak postavke TENDER_STORE na sqlite i ponovno pokretanje vraćaju lokalne podatke, bez naknadnih izmjena iz oblaka. Sačuvaj obje baze prije promjene.
- Skripta demo/migrate.mjs namijenjena je inicijalnom prijenosu. Ne pokreći ponovo za stalnu sinhronizaciju. Nacionalni skup nastavlja rasti i može preći kapacitet projekta.

## Provjera

demo/verify-cloud.mjs poredi broj redova i sažetke sortiranih identifikatora svake tabele s kopijom, provjerava zbir u feningima, pretragu i probne upise koje poništi u istoj transakciji. Nakon redovnog korištenja aplikacije broj profila i analiza se može promijeniti.
