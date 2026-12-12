// Years are inclusive on entry and exclusive on exit. Each view is a
// snapshot after that year's changes. Oldest starting year is derived.
export const through = 2026
const six = "BEL DEU FRA ITA LUX NLD"
const ten = "CYP CZE EST HUN LVA LTU MLT POL SVK SVN"
const three = "AUT FIN SWE"
const twelve = six+" DNK GBR IRL GRC ESP PRT"
export const regions = {
  EU: {
    name:"European Union", pending:"Candidates",
    joins:{1958:six,1973:"DNK GBR IRL",1981:"GRC",1986:"ESP PRT",1995:three,2004:ten,2007:"BGR ROU",2013:"HRV"},
    exits:{2020:"GBR"},
    // Earlier rounds use the opening of negotiations. The Luxembourg
    // process included all eleven applicants, with talks staged in groups.
    waiting:{
      1961:"GBR DNK",1962:"IRL NOR",1970:"DNK GBR IRL NOR",1976:"GRC",1978:"PRT",1979:"ESP",
      1993:three+" NOR",1997:"BGR CYP CZE EST HUN LVA LTU POL ROU SVK SVN",
      1999:"MLT TUR",2004:"HRV",2005:"MKD",2010:"ISL MNE",2012:"SRB",2014:"ALB",
      2022:"BIH MDA UKR",2023:"GEO"
    },
    withdrawals:{1963:"GBR DNK IRL NOR",1972:"NOR",1994:"NOR",2015:"ISL"},
    notes:{
      1972:"Norway voted against joining the European Communities.",
      1990:"German reunification brought East Germany into the European Communities.",
      1993:"The Maastricht Treaty created the European Union.",
      1994:"Norway voted against joining the EU.",
      2015:"Iceland asked to be removed from the candidate list.",
      2016:"The UK voted to leave the EU. It remained a member until 2020.",
      2020:"The United Kingdom left the EU on 31 January."
    }
  },
  Euro: {
    name:"Euro area",pending:"In ERM II",
    joins:{1999:six+" AUT ESP FIN IRL PRT",2001:"GRC",2007:"SVN",2008:"CYP MLT",2009:"SVK",2011:"EST",2014:"LVA",2015:"LTU",2023:"HRV",2026:"BGR"},
    waiting:{1999:"DNK GRC",2004:"EST LTU SVN",2005:"CYP LVA MLT SVK",2020:"BGR HRV"},
    notes:{2002:"Euro notes and coins entered circulation in 12 countries."}
  },
  Schengen: {
    name:"Schengen Area",pending:"Awaiting full entry",
    joins:{1995:"BEL DEU ESP FRA LUX NLD PRT",1997:"AUT ITA",2000:"GRC",
      2001:"DNK FIN ISL NOR SWE",2007:"CZE EST HUN LVA LTU MLT POL SVK SVN",
      2008:"CHE",2011:"LIE",2023:"HRV",2025:"BGR ROU"},
    waiting:{1985:"BEL DEU FRA LUX NLD",1990:"ITA",1991:"ESP PRT",1992:"GRC",1995:"AUT",
      1996:"DNK FIN ISL NOR SWE",2004:ten+" CHE",2007:"BGR ROU",2008:"LIE",2013:"HRV"},
    notes:{
      1985:"Five countries signed the Schengen Agreement. Border checks first ended in 1995.",
      1990:"The Schengen Convention set out how to lift internal border controls.",
      2024:"Bulgaria and Romania lifted air and sea checks in March. Land checks ended in January 2025."
    }
  },
  EEA: {
    name:"European Economic Area",
    joins:{1994:twelve+" "+three+" ISL NOR",1995:"LIE",2004:ten,2007:"BGR ROU",2014:"HRV"},
    exits:{2020:"GBR"},
    notes:{2013:"Croatia joined the EU. Its EEA agreement began to apply in 2014.",2020:"The UK left the EEA but kept single market access through the end of 2020."}
  },
  EFTA: {
    name:"European Free Trade Association",
    joins:{1960:"AUT CHE DNK GBR NOR PRT SWE",1970:"ISL",1986:"FIN",1991:"LIE"},
    exits:{1973:"DNK GBR",1986:"PRT",1995:three},
    notes:{1961:"Finland became an associate member. Full membership followed in 1986.",
      1973:"Denmark and the UK left EFTA to join the European Communities.",
      1986:"Portugal left EFTA to join the European Communities.",
      1995:"Austria, Finland and Sweden left EFTA to join the EU."}
  },
  NATO: {
    name:"North Atlantic Treaty Organization",pending:"Aspirants",
    joins:{
      1949:"BEL CAN DNK FRA ISL ITA LUX NLD NOR PRT GBR USA",
      1952:"GRC TUR",1955:"DEU",1982:"ESP",1999:"CZE HUN POL",
      2004:"BGR EST LVA LTU ROU SVK SVN",2009:"ALB HRV",
      2017:"MNE",2020:"MKD",2023:"FIN",2024:"SWE"
    },
    // Accession protocols for the early rounds. Later dates use NATO's
    // invitations, Membership Action Plans, Intensified Dialogues or applications.
    waiting:{
      1951:"GRC TUR",1954:"DEU",1981:"ESP",1997:"CZE HUN POL",
      1999:"ALB BGR EST LVA LTU MKD ROU SVK SVN",2002:"HRV",
      2005:"UKR",2006:"GEO",2008:"BIH MNE",2017:"UKR",2022:"FIN SWE"
    },
    withdrawals:{2010:"UKR"},
    notes:{
      1990:"German reunification extended NATO membership to the former East Germany.",
      2022:"Finland and Sweden applied to join NATO on 18 May."
    }
  }
}
