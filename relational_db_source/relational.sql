-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Jun 13, 2026 at 12:32 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `promet`
--

-- --------------------------------------------------------

--
-- Table structure for table `grad`
--

CREATE TABLE `grad` (
  `GradID` int(11) NOT NULL,
  `NazivGrada` varchar(100) NOT NULL,
  `ZupanijaID` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `karta`
--

CREATE TABLE `karta` (
  `KartaID` int(11) NOT NULL,
  `TipKarte` varchar(50) NOT NULL,
  `TrenutnaCijena` decimal(10,2) NOT NULL,
  `ZonaVrijedi` int(11) DEFAULT NULL,
  `Trajanje` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `kartavoznja`
--

CREATE TABLE `kartavoznja` (
  `KupnjaID` int(11) NOT NULL,
  `VoznjaID` int(11) NOT NULL,
  `VrijemeAktivacije` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `kupnjakarte`
--

CREATE TABLE `kupnjakarte` (
  `KupnjaID` int(11) NOT NULL,
  `PutnikID` int(11) NOT NULL,
  `KartaID` int(11) NOT NULL,
  `DatumKupnje` timestamp NOT NULL DEFAULT current_timestamp(),
  `PlacenaCijena` decimal(10,2) NOT NULL,
  `NacinPlacanja` varchar(50) DEFAULT NULL,
  `PrvaAktivacija` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Triggers `kupnjakarte`
--
DELIMITER $$
CREATE TRIGGER `tr_PostaviPlacenuCijenu` BEFORE INSERT ON `kupnjakarte` FOR EACH ROW BEGIN
    DECLARE v_Cijena DECIMAL(10,2);

    IF NEW.PlacenaCijena IS NULL OR NEW.PlacenaCijena = 0 THEN
        SELECT TrenutnaCijena INTO v_Cijena
        FROM Karta
        WHERE KartaID = NEW.KartaID;

        SET NEW.PlacenaCijena = v_Cijena;
    END IF;
END
$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Table structure for table `linija`
--

CREATE TABLE `linija` (
  `LinijaID` int(11) NOT NULL,
  `NazivLinije` varchar(100) NOT NULL,
  `TipPrijevoza` varchar(50) NOT NULL,
  `Aktivna` tinyint(1) NOT NULL DEFAULT 1,
  `Smjer` varchar(50) DEFAULT NULL,
  `PrijevoznikID` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `linijastanica`
--

CREATE TABLE `linijastanica` (
  `LinijaID` int(11) NOT NULL,
  `StanicaID` int(11) NOT NULL,
  `Redoslijed` int(11) NOT NULL,
  `VrijemeDolaska` time DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `prijevoznik`
--

CREATE TABLE `prijevoznik` (
  `PrijevoznikID` int(11) NOT NULL,
  `Naziv` varchar(150) NOT NULL,
  `OIB` char(11) NOT NULL,
  `SjedisteGradID` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `putnik`
--

CREATE TABLE `putnik` (
  `PutnikID` int(11) NOT NULL,
  `Ime` varchar(100) NOT NULL,
  `Prezime` varchar(100) NOT NULL,
  `Email` varchar(150) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `stanica`
--

CREATE TABLE `stanica` (
  `StanicaID` int(11) NOT NULL,
  `NazivStanice` varchar(150) NOT NULL,
  `Adresa` varchar(200) DEFAULT NULL,
  `Zona` int(11) DEFAULT NULL,
  `GradID` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `vozac`
--

CREATE TABLE `vozac` (
  `VozacID` int(11) NOT NULL,
  `Ime` varchar(100) NOT NULL,
  `Prezime` varchar(100) NOT NULL,
  `BrojDozvole` varchar(50) NOT NULL,
  `DatumZaposlenja` date DEFAULT NULL,
  `PrijevoznikID` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `vozilo`
--

CREATE TABLE `vozilo` (
  `VoziloID` int(11) NOT NULL,
  `Registracija` varchar(50) NOT NULL,
  `Kapacitet` int(11) NOT NULL DEFAULT 0,
  `TipVozila` varchar(50) DEFAULT NULL,
  `GodinaProizvodnje` int(11) DEFAULT NULL,
  `PrijevoznikID` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `voznja`
--

CREATE TABLE `voznja` (
  `VoznjaID` int(11) NOT NULL,
  `LinijaID` int(11) NOT NULL,
  `VoziloID` int(11) NOT NULL,
  `VozacID` int(11) NOT NULL,
  `VrijemePolaska` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `VrijemeDolaska` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Triggers `voznja`
--
DELIMITER $$
CREATE TRIGGER `tr_ProvjeraKapaciteta` BEFORE INSERT ON `voznja` FOR EACH ROW BEGIN
    DECLARE v_Kapacitet INT;

    SELECT Kapacitet INTO v_Kapacitet
    FROM Vozilo
    WHERE VoziloID = NEW.VoziloID;

    IF v_Kapacitet <= 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: The selected vehicle has no passenger capacity!';
    END IF;
END
$$
DELIMITER ;
DELIMITER $$
CREATE TRIGGER `tr_ProvjeraVozacaPrijevoznik` BEFORE INSERT ON `voznja` FOR EACH ROW BEGIN
    DECLARE v_PrijevoznikLinije INT;
    DECLARE v_PrijevoznikVozaca INT;

    SELECT PrijevoznikID INTO v_PrijevoznikLinije
    FROM Linija
    WHERE LinijaID = NEW.LinijaID;

    SELECT PrijevoznikID INTO v_PrijevoznikVozaca
    FROM Vozac
    WHERE VozacID = NEW.VozacID;

    IF v_PrijevoznikLinije <> v_PrijevoznikVozaca THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: The driver does not work for the operator that owns this line!';
    END IF;
END
$$
DELIMITER ;
DELIMITER $$
CREATE TRIGGER `tr_ProvjeraVremenaVoznje` BEFORE INSERT ON `voznja` FOR EACH ROW BEGIN
    IF NEW.VrijemeDolaska IS NOT NULL
       AND NEW.VrijemeDolaska <= NEW.VrijemePolaska THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Arrival time must be after departure time!';
    END IF;
END
$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_analiza_flote`
-- (See below for the actual view)
--
CREATE TABLE `v_analiza_flote` (
`Prijevoznik` varchar(150)
,`Grad` varchar(100)
,`Ukupno vozila` bigint(21)
,`Ukupno vozača` bigint(21)
,`Vozača po vozilu` decimal(23,2)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_izvjestaj_prodaje`
-- (See below for the actual view)
--
CREATE TABLE `v_izvjestaj_prodaje` (
`TipKarte` varchar(50)
,`TrenutnaListaCijena` decimal(10,2)
,`BrojProdanihKarata` bigint(21)
,`UkupniPrihod` decimal(32,2)
,`ProsjecnaPlacenaCijena` decimal(14,6)
,`PrvaProdaja` timestamp
,`ZadnjaProdaja` timestamp
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_izvjestaj_zaposlenici`
-- (See below for the actual view)
--
CREATE TABLE `v_izvjestaj_zaposlenici` (
`Prijevoznik` varchar(150)
,`Grad` varchar(100)
,`Broj vozača` bigint(21)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_operativni_dnevnik`
-- (See below for the actual view)
--
CREATE TABLE `v_operativni_dnevnik` (
`VoznjaID` int(11)
,`VrijemePolaska` timestamp
,`VrijemeDolaska` timestamp
,`TrajanjeMinuta` bigint(21)
,`NazivLinije` varchar(100)
,`TipPrijevoza` varchar(50)
,`Vozac` varchar(201)
,`BrojDozvole` varchar(50)
,`Registracija` varchar(50)
,`TipVozila` varchar(50)
,`Kapacitet` int(11)
,`Prijevoznik` varchar(150)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_prijevoznici`
-- (See below for the actual view)
--
CREATE TABLE `v_prijevoznici` (
`OIB` char(11)
,`Prijevoznik` varchar(150)
,`Sjedište` varchar(100)
,`Županija` varchar(100)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_putnici_kartoteka`
-- (See below for the actual view)
--
CREATE TABLE `v_putnici_kartoteka` (
`PutnikID` int(11)
,`Putnik` varchar(201)
,`Email` varchar(150)
,`TipKarte` varchar(50)
,`KupnjaID` int(11)
,`DatumKupnje` timestamp
,`PlacenaCijena` decimal(10,2)
,`NacinPlacanja` varchar(50)
,`PrvaAktivacija` timestamp
,`StatusKarte` varchar(18)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_raspored_vozaca`
-- (See below for the actual view)
--
CREATE TABLE `v_raspored_vozaca` (
`Vozac` varchar(201)
,`BrojDozvole` varchar(50)
,`Prijevoznik` varchar(150)
,`NazivLinije` varchar(100)
,`TipPrijevoza` varchar(50)
,`VrijemePolaska` timestamp
,`VrijemeDolaska` timestamp
,`Vozilo` varchar(50)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_vozni_park`
-- (See below for the actual view)
--
CREATE TABLE `v_vozni_park` (
`Prijevoznik` varchar(150)
,`Grad` varchar(100)
,`Tip vozila` varchar(50)
,`Broj` bigint(21)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_vozni_red`
-- (See below for the actual view)
--
CREATE TABLE `v_vozni_red` (
`NazivLinije` varchar(100)
,`TipPrijevoza` varchar(50)
,`Smjer` varchar(50)
,`Prijevoznik` varchar(150)
,`Redoslijed` int(11)
,`NazivStanice` varchar(150)
,`AdresaStanice` varchar(200)
,`Zona` int(11)
,`VrijemeDolaska` time
);

-- --------------------------------------------------------

--
-- Table structure for table `zupanija`
--

CREATE TABLE `zupanija` (
  `ZupanijaID` int(11) NOT NULL,
  `NazivZupanije` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Structure for view `v_analiza_flote`
--
DROP TABLE IF EXISTS `v_analiza_flote`;

CREATE VIEW `v_analiza_flote`  AS SELECT `p`.`Naziv` AS `Prijevoznik`, `g`.`NazivGrada` AS `Grad`, count(distinct `v`.`VoziloID`) AS `Ukupno vozila`, count(distinct `d`.`VozacID`) AS `Ukupno vozača`, round(count(distinct `d`.`VozacID`) / count(distinct `v`.`VoziloID`),2) AS `Vozača po vozilu` FROM (((`prijevoznik` `p` left join `vozilo` `v` on(`p`.`PrijevoznikID` = `v`.`PrijevoznikID`)) left join `vozac` `d` on(`p`.`PrijevoznikID` = `d`.`PrijevoznikID`)) join `grad` `g` on(`p`.`SjedisteGradID` = `g`.`GradID`)) GROUP BY `p`.`PrijevoznikID` ORDER BY count(distinct `v`.`VoziloID`) DESC ;

-- --------------------------------------------------------

--
-- Structure for view `v_izvjestaj_prodaje`
--
DROP TABLE IF EXISTS `v_izvjestaj_prodaje`;

CREATE VIEW `v_izvjestaj_prodaje`  AS SELECT `k`.`TipKarte` AS `TipKarte`, `k`.`TrenutnaCijena` AS `TrenutnaListaCijena`, count(`kk`.`KupnjaID`) AS `BrojProdanihKarata`, sum(`kk`.`PlacenaCijena`) AS `UkupniPrihod`, avg(`kk`.`PlacenaCijena`) AS `ProsjecnaPlacenaCijena`, min(`kk`.`DatumKupnje`) AS `PrvaProdaja`, max(`kk`.`DatumKupnje`) AS `ZadnjaProdaja` FROM (`karta` `k` left join `kupnjakarte` `kk` on(`k`.`KartaID` = `kk`.`KartaID`)) GROUP BY `k`.`KartaID`, `k`.`TipKarte`, `k`.`TrenutnaCijena` ;

-- --------------------------------------------------------

--
-- Structure for view `v_izvjestaj_zaposlenici`
--
DROP TABLE IF EXISTS `v_izvjestaj_zaposlenici`;

CREATE VIEW `v_izvjestaj_zaposlenici`  AS SELECT `p`.`Naziv` AS `Prijevoznik`, `g`.`NazivGrada` AS `Grad`, count(`v`.`VozacID`) AS `Broj vozača` FROM ((`prijevoznik` `p` join `vozac` `v` on(`p`.`PrijevoznikID` = `v`.`PrijevoznikID`)) join `grad` `g` on(`p`.`SjedisteGradID` = `g`.`GradID`)) GROUP BY `p`.`PrijevoznikID` ORDER BY `p`.`Naziv` ASC ;

-- --------------------------------------------------------

--
-- Structure for view `v_operativni_dnevnik`
--
DROP TABLE IF EXISTS `v_operativni_dnevnik`;

CREATE VIEW `v_operativni_dnevnik`  AS SELECT `v`.`VoznjaID` AS `VoznjaID`, `v`.`VrijemePolaska` AS `VrijemePolaska`, `v`.`VrijemeDolaska` AS `VrijemeDolaska`, timestampdiff(MINUTE,`v`.`VrijemePolaska`,`v`.`VrijemeDolaska`) AS `TrajanjeMinuta`, `l`.`NazivLinije` AS `NazivLinije`, `l`.`TipPrijevoza` AS `TipPrijevoza`, concat(`vz`.`Ime`,' ',`vz`.`Prezime`) AS `Vozac`, `vz`.`BrojDozvole` AS `BrojDozvole`, `vo`.`Registracija` AS `Registracija`, `vo`.`TipVozila` AS `TipVozila`, `vo`.`Kapacitet` AS `Kapacitet`, `p`.`Naziv` AS `Prijevoznik` FROM ((((`voznja` `v` join `linija` `l` on(`v`.`LinijaID` = `l`.`LinijaID`)) join `vozac` `vz` on(`v`.`VozacID` = `vz`.`VozacID`)) join `vozilo` `vo` on(`v`.`VoziloID` = `vo`.`VoziloID`)) join `prijevoznik` `p` on(`l`.`PrijevoznikID` = `p`.`PrijevoznikID`)) ;

-- --------------------------------------------------------

--
-- Structure for view `v_prijevoznici`
--
DROP TABLE IF EXISTS `v_prijevoznici`;

CREATE VIEW `v_prijevoznici`  AS SELECT `p`.`OIB` AS `OIB`, `p`.`Naziv` AS `Prijevoznik`, `g`.`NazivGrada` AS `Sjedište`, `z`.`NazivZupanije` AS `Županija` FROM ((`prijevoznik` `p` join `grad` `g` on(`p`.`SjedisteGradID` = `g`.`GradID`)) join `zupanija` `z` on(`g`.`ZupanijaID` = `z`.`ZupanijaID`)) ;

-- --------------------------------------------------------

--
-- Structure for view `v_putnici_kartoteka`
--
DROP TABLE IF EXISTS `v_putnici_kartoteka`;

CREATE VIEW `v_putnici_kartoteka`  AS SELECT `p`.`PutnikID` AS `PutnikID`, concat(`p`.`Ime`,' ',`p`.`Prezime`) AS `Putnik`, `p`.`Email` AS `Email`, `k`.`TipKarte` AS `TipKarte`, `kk`.`KupnjaID` AS `KupnjaID`, `kk`.`DatumKupnje` AS `DatumKupnje`, `kk`.`PlacenaCijena` AS `PlacenaCijena`, `kk`.`NacinPlacanja` AS `NacinPlacanja`, `kk`.`PrvaAktivacija` AS `PrvaAktivacija`, CASE WHEN `kk`.`PrvaAktivacija` is null THEN 'Not yet activated' WHEN `k`.`Trajanje` is null THEN 'Single-ride (used)' WHEN `kk`.`PrvaAktivacija` + interval `k`.`Trajanje` minute > current_timestamp() THEN 'Active' ELSE 'Expired' END AS `StatusKarte` FROM ((`putnik` `p` join `kupnjakarte` `kk` on(`p`.`PutnikID` = `kk`.`PutnikID`)) join `karta` `k` on(`kk`.`KartaID` = `k`.`KartaID`)) ;

-- --------------------------------------------------------

--
-- Structure for view `v_raspored_vozaca`
--
DROP TABLE IF EXISTS `v_raspored_vozaca`;

CREATE VIEW `v_raspored_vozaca`  AS SELECT concat(`vz`.`Ime`,' ',`vz`.`Prezime`) AS `Vozac`, `vz`.`BrojDozvole` AS `BrojDozvole`, `p`.`Naziv` AS `Prijevoznik`, `l`.`NazivLinije` AS `NazivLinije`, `l`.`TipPrijevoza` AS `TipPrijevoza`, `v`.`VrijemePolaska` AS `VrijemePolaska`, `v`.`VrijemeDolaska` AS `VrijemeDolaska`, `vo`.`Registracija` AS `Vozilo` FROM ((((`vozac` `vz` join `prijevoznik` `p` on(`vz`.`PrijevoznikID` = `p`.`PrijevoznikID`)) join `voznja` `v` on(`vz`.`VozacID` = `v`.`VozacID`)) join `linija` `l` on(`v`.`LinijaID` = `l`.`LinijaID`)) join `vozilo` `vo` on(`v`.`VoziloID` = `vo`.`VoziloID`)) ORDER BY `vz`.`Prezime` ASC, `vz`.`Ime` ASC, `v`.`VrijemePolaska` ASC ;

-- --------------------------------------------------------

--
-- Structure for view `v_vozni_park`
--
DROP TABLE IF EXISTS `v_vozni_park`;

CREATE VIEW `v_vozni_park`  AS SELECT `p`.`Naziv` AS `Prijevoznik`, `g`.`NazivGrada` AS `Grad`, `v`.`TipVozila` AS `Tip vozila`, count(`v`.`TipVozila`) AS `Broj` FROM ((`prijevoznik` `p` join `vozilo` `v` on(`p`.`PrijevoznikID` = `v`.`PrijevoznikID`)) join `grad` `g` on(`p`.`SjedisteGradID` = `g`.`GradID`)) GROUP BY `p`.`PrijevoznikID`, `v`.`TipVozila` ;

-- --------------------------------------------------------

--
-- Structure for view `v_vozni_red`
--
DROP TABLE IF EXISTS `v_vozni_red`;

CREATE VIEW `v_vozni_red`  AS SELECT `l`.`NazivLinije` AS `NazivLinije`, `l`.`TipPrijevoza` AS `TipPrijevoza`, `l`.`Smjer` AS `Smjer`, `p`.`Naziv` AS `Prijevoznik`, `ls`.`Redoslijed` AS `Redoslijed`, `s`.`NazivStanice` AS `NazivStanice`, `s`.`Adresa` AS `AdresaStanice`, `s`.`Zona` AS `Zona`, `ls`.`VrijemeDolaska` AS `VrijemeDolaska` FROM (((`linija` `l` join `linijastanica` `ls` on(`l`.`LinijaID` = `ls`.`LinijaID`)) join `stanica` `s` on(`ls`.`StanicaID` = `s`.`StanicaID`)) join `prijevoznik` `p` on(`l`.`PrijevoznikID` = `p`.`PrijevoznikID`)) ORDER BY `l`.`NazivLinije` ASC, `ls`.`Redoslijed` ASC ;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `grad`
--
ALTER TABLE `grad`
  ADD PRIMARY KEY (`GradID`),
  ADD UNIQUE KEY `NazivGrada` (`NazivGrada`),
  ADD KEY `ZupanijaID` (`ZupanijaID`);

--
-- Indexes for table `karta`
--
ALTER TABLE `karta`
  ADD PRIMARY KEY (`KartaID`);

--
-- Indexes for table `kartavoznja`
--
ALTER TABLE `kartavoznja`
  ADD PRIMARY KEY (`KupnjaID`,`VoznjaID`),
  ADD KEY `VoznjaID` (`VoznjaID`);

--
-- Indexes for table `kupnjakarte`
--
ALTER TABLE `kupnjakarte`
  ADD PRIMARY KEY (`KupnjaID`),
  ADD KEY `PutnikID` (`PutnikID`),
  ADD KEY `KartaID` (`KartaID`);

--
-- Indexes for table `linija`
--
ALTER TABLE `linija`
  ADD PRIMARY KEY (`LinijaID`),
  ADD KEY `PrijevoznikID` (`PrijevoznikID`);

--
-- Indexes for table `linijastanica`
--
ALTER TABLE `linijastanica`
  ADD PRIMARY KEY (`LinijaID`,`StanicaID`),
  ADD KEY `StanicaID` (`StanicaID`);

--
-- Indexes for table `prijevoznik`
--
ALTER TABLE `prijevoznik`
  ADD PRIMARY KEY (`PrijevoznikID`),
  ADD UNIQUE KEY `OIB` (`OIB`),
  ADD KEY `SjedisteGradID` (`SjedisteGradID`);

--
-- Indexes for table `putnik`
--
ALTER TABLE `putnik`
  ADD PRIMARY KEY (`PutnikID`),
  ADD UNIQUE KEY `Email` (`Email`);

--
-- Indexes for table `stanica`
--
ALTER TABLE `stanica`
  ADD PRIMARY KEY (`StanicaID`),
  ADD KEY `GradID` (`GradID`);

--
-- Indexes for table `vozac`
--
ALTER TABLE `vozac`
  ADD PRIMARY KEY (`VozacID`),
  ADD UNIQUE KEY `BrojDozvole` (`BrojDozvole`),
  ADD KEY `PrijevoznikID` (`PrijevoznikID`);

--
-- Indexes for table `vozilo`
--
ALTER TABLE `vozilo`
  ADD PRIMARY KEY (`VoziloID`),
  ADD UNIQUE KEY `Registracija` (`Registracija`),
  ADD KEY `PrijevoznikID` (`PrijevoznikID`);

--
-- Indexes for table `voznja`
--
ALTER TABLE `voznja`
  ADD PRIMARY KEY (`VoznjaID`),
  ADD KEY `LinijaID` (`LinijaID`),
  ADD KEY `VoziloID` (`VoziloID`),
  ADD KEY `VozacID` (`VozacID`);

--
-- Indexes for table `zupanija`
--
ALTER TABLE `zupanija`
  ADD PRIMARY KEY (`ZupanijaID`),
  ADD UNIQUE KEY `NazivZupanije` (`NazivZupanije`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `grad`
--
ALTER TABLE `grad`
  MODIFY `GradID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `karta`
--
ALTER TABLE `karta`
  MODIFY `KartaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `kupnjakarte`
--
ALTER TABLE `kupnjakarte`
  MODIFY `KupnjaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `linija`
--
ALTER TABLE `linija`
  MODIFY `LinijaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `prijevoznik`
--
ALTER TABLE `prijevoznik`
  MODIFY `PrijevoznikID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `putnik`
--
ALTER TABLE `putnik`
  MODIFY `PutnikID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `stanica`
--
ALTER TABLE `stanica`
  MODIFY `StanicaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `vozac`
--
ALTER TABLE `vozac`
  MODIFY `VozacID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `vozilo`
--
ALTER TABLE `vozilo`
  MODIFY `VoziloID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `voznja`
--
ALTER TABLE `voznja`
  MODIFY `VoznjaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `zupanija`
--
ALTER TABLE `zupanija`
  MODIFY `ZupanijaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `grad`
--
ALTER TABLE `grad`
  ADD CONSTRAINT `grad_ibfk_1` FOREIGN KEY (`ZupanijaID`) REFERENCES `zupanija` (`ZupanijaID`);

--
-- Constraints for table `kartavoznja`
--
ALTER TABLE `kartavoznja`
  ADD CONSTRAINT `kartavoznja_ibfk_1` FOREIGN KEY (`KupnjaID`) REFERENCES `kupnjakarte` (`KupnjaID`),
  ADD CONSTRAINT `kartavoznja_ibfk_2` FOREIGN KEY (`VoznjaID`) REFERENCES `voznja` (`VoznjaID`);

--
-- Constraints for table `kupnjakarte`
--
ALTER TABLE `kupnjakarte`
  ADD CONSTRAINT `kupnjakarte_ibfk_1` FOREIGN KEY (`PutnikID`) REFERENCES `putnik` (`PutnikID`),
  ADD CONSTRAINT `kupnjakarte_ibfk_2` FOREIGN KEY (`KartaID`) REFERENCES `karta` (`KartaID`);

--
-- Constraints for table `linija`
--
ALTER TABLE `linija`
  ADD CONSTRAINT `linija_ibfk_1` FOREIGN KEY (`PrijevoznikID`) REFERENCES `prijevoznik` (`PrijevoznikID`);

--
-- Constraints for table `linijastanica`
--
ALTER TABLE `linijastanica`
  ADD CONSTRAINT `linijastanica_ibfk_1` FOREIGN KEY (`LinijaID`) REFERENCES `linija` (`LinijaID`),
  ADD CONSTRAINT `linijastanica_ibfk_2` FOREIGN KEY (`StanicaID`) REFERENCES `stanica` (`StanicaID`);

--
-- Constraints for table `prijevoznik`
--
ALTER TABLE `prijevoznik`
  ADD CONSTRAINT `prijevoznik_ibfk_1` FOREIGN KEY (`SjedisteGradID`) REFERENCES `grad` (`GradID`);

--
-- Constraints for table `stanica`
--
ALTER TABLE `stanica`
  ADD CONSTRAINT `stanica_ibfk_1` FOREIGN KEY (`GradID`) REFERENCES `grad` (`GradID`);

--
-- Constraints for table `vozac`
--
ALTER TABLE `vozac`
  ADD CONSTRAINT `vozac_ibfk_1` FOREIGN KEY (`PrijevoznikID`) REFERENCES `prijevoznik` (`PrijevoznikID`);

--
-- Constraints for table `vozilo`
--
ALTER TABLE `vozilo`
  ADD CONSTRAINT `vozilo_ibfk_1` FOREIGN KEY (`PrijevoznikID`) REFERENCES `prijevoznik` (`PrijevoznikID`);

--
-- Constraints for table `voznja`
--
ALTER TABLE `voznja`
  ADD CONSTRAINT `voznja_ibfk_1` FOREIGN KEY (`LinijaID`) REFERENCES `linija` (`LinijaID`),
  ADD CONSTRAINT `voznja_ibfk_2` FOREIGN KEY (`VoziloID`) REFERENCES `vozilo` (`VoziloID`),
  ADD CONSTRAINT `voznja_ibfk_3` FOREIGN KEY (`VozacID`) REFERENCES `vozac` (`VozacID`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
