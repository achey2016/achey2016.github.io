// Échelles à fort contraste pour Annie Moulin, CNRS
// Code HTML/javascript/CSS par Anne Cheylus, CNRS


// Liste des questions
var listeQuestions = [
  "Choisissez une valeur",
  "Choisissez à nouveau",
  "Choississez une dernière fois"
];

// temps maximum pour repondre : dix minutes (600000 ms)
var maxwait = 600000;

// Durée d'intertrial pour les questions : 1 seconde (1000ms)
var intertrial = 1000;

// initialisation de la référence au callback du timeout
var checkTimeoutInterval = false;


// Traduction des questions en liste de tests
var listeTests = listeQuestions.map(q => ({'question': q, 'sous_echelle': 'H', 'nom_var' : 'V', 'type_data': 'T'}));

// Faut-il randomiser ?
var aRandomiser = 'non';
// Faut-il rapporter les scores ?
var scoresARapporter = 'non';
// Max des séquences pour la randomisation
var seqMax = {};

// Type échelle (par défaut) ou boutons
var scaleStyle = 'default';

// Test courant et prévision de questions à sauter
var currentTest=-1;
var nextskip = 0;

// Blob à libérer en mémoire à la fin 
var csvBlobUrl = null;

// Enregistrer la réponse
var setinfotrial = function(e) {
  console.log('setinfotrial ' + e.currentTarget.id + ' ' + e.type + ' ' + e.currentTarget.value);
  // seulement si le trial a debute
  if(listeTests[currentTest].debut) {
    // si choix sur l'échelle
    if (currentTest>=0 && currentTest < listeTests.length && e && e.currentTarget ) {
      // Noter la réponse, autoriser le passage à la suite
      if (e.currentTarget.value) {
        // pour mousedown ou touchstart, "value" n'a pas encore changé
        // mais il faut quand même l'enregistrer au cas où elle ne changerait pas
        listeTests[currentTest].response = e.currentTarget.value;
        // pour les rappels les réponses justes sont 2 et 3, sinon 0 et 1
        listeTests[currentTest].juste = listeTests[currentTest].sous_echelle.indexOf('rappel')>=0 ? 
                                        (e.currentTarget.value >= 2) : 
                                        (e.currentTarget.value < 2);
        document.getElementById("OKnext").disabled = false;
        document.getElementById("scale").classList.remove('untouched');
        // feedback choix bouton
        document.querySelectorAll('.btnstyle').forEach(d => d.className='btnstyle btnstyle' + e.currentTarget.value );
      }
      // timing au début du toucher ou du clic
      if((e.type === "touchstart") || (e.type === "mousedown")) {
        listeTests[currentTest].fin = new Date();
        listeTests[currentTest].RT1 = listeTests[currentTest].fin.getTime() - listeTests[currentTest].debut.getTime();
      }
    } 
  } 
};

// stockage local
var getCjtStorage = function() {
    var myStorage = window.localStorage;
    var cjt = myStorage.getItem('cjt');
    if(!cjt) {
      console.log("pas de stockage local : initialisation");
      cjt = { ipad: Date.now().toString(36) + Math.random().toString(36).replace(/^0\./,''),
              sessions: [],
              testdata : []};
    } else {
      cjt = JSON.parse(cjt);
    }
    return (cjt);
};
var setCjtStorage = function (cjt) {
    var myStorage = window.localStorage;
    myStorage.setItem('cjt',JSON.stringify(cjt));
    return "0";
};
var clearCjtStorage = function() {
  var myStorage = window.localStorage;
  myStorage.removeItem('cjt');
  return "0";
};
// calcul des scores par sous-echelle
var scoreReponse = function(td) {
  let score = parseInt(td.response, 10);
  // Likert inversé pour scale7 1-2-...-7 => 7-6-...-1
  if (td.type == 'Likert-Scale Negative item') {
    score = 8 - score;
  }
  return(score);
}
var calculScoresSousEchelle = function(ltt,se) {
  let lt = ltt.filter(t =>((t.type!='consigne') && (t.sous_echelle==se) && t.hasOwnProperty('response')));
  let score = lt.map(x => scoreReponse(x)).reduce((x,y)=>(x+y),0);
  score = "" + (score/lt.length).toPrecision(2) ;
  return(score );
};
var calculScoresTest = function(td) {
  let lt = listeTests.filter(t =>((t.type!='consigne') && (t.type_data==td) && t.hasOwnProperty('response')));
  let se = Array.from(new Set(lt.filter(t=>(t.type!='consigne')).map(t => (t.sous_echelle))));
  let score = se.reduce((x,y) => (Object.assign(x,Object.fromEntries([[y,calculScoresSousEchelle(lt,y)]]))),{});
  let scoretest = lt.map(x => scoreReponse(x)).reduce((x,y)=>(x+y),0);
  scoretest = "" + (scoretest/lt.length).toPrecision(2) ;
  score.score = scoretest;
  return(score);
};
// Taux de fausses alarmes (nFAmin si liste vide)
var calculFalseAlarmRate = function(td, nFAmin = 0) {
  let sstt = ['nouveau','rappel','nouveau irrégulier'];
  let lt = listeTests.filter(t =>((t.type!='consigne') && (t.type_data==td) && t.hasOwnProperty('response') && sstt.indexOf(t.sous_echelle)>=0));
  let lfa = lt.filter(t=> t.juste===false && t.sous_echelle!=='rappel' )
  let N = lt.length;
  let nFA = Math.min(N - nFAmin, Math.max(nFAmin, lfa.length));
  return(nFA/Math.max(1,N));
}
// Taux de Bonnes réponses (0 si liste vide)
var calculHitRate = function(td, nHitMin = 0) {
  let sstt = ['nouveau','rappel','nouveau irrégulier'];
  let lt = listeTests.filter(t =>((t.type!='consigne') && (t.type_data==td) && t.hasOwnProperty('response') && sstt.indexOf(t.sous_echelle)>=0));
  let lhit = lt.filter(t=> t.juste===true )
  let N = lt.length;
  let nHit = Math.min(N - nHitMin, Math.max(nHitMin, lhit.length));
  return(nHit/Math.max(1,N));
}
// D' = Z(Hit rate) - Z(FA rate) avec au moins 0.5/N et au plus 1-0.5/N pour les taux
var calculDPrime = function(td) {
  return (qnorm(calculHitRate(td, 0.5) - calculFalseAlarmRate(td, 0.5)));
}
var strScores = function(td) {
  score = calculScoresTest(td);
  str = "<h3>" + td + " : " + score.score + " en moyenne</h3><ul>" ;
  delete score.score;
  str += Object.entries(score).map(x=>('<li>' + x[0] + ' : ' + x[1] + ' en moyenne</li>')).reduce((x,y)=>(x+y),'');
  str += "</ul>";
  return(str);
};

// fin du test
var endTest = function(e) {
  preventDefaultGestures = false;
  document.getElementById("pausescreen").hidden = true;
  document.getElementById("testscreen").hidden=true;
  document.getElementById("endscreen").hidden=false;
  if (checkTimeoutInterval) {
    clearInterval(checkTimeoutInterval);
    checkTimeoutInterval = false;
  }
  if (csvBlobUrl) {
    URL.revokeObjectURL(csvBlobUrl);
  }
  // Modifier le numero du sujet pour l'enregistrement
  if(listeTests[0].debut) {
    var date_heure = listeTests[0].debut.toISOString().substr(0,16).replace(/-|T|:/g,"");
    var csv_name = listeTests[0].participant + "_" + document.title + "_" + date_heure + ".csv";
    document.getElementById("allCSV").download=csv_name;
    document.getElementById("allCSV").innerHTML = "Enregistrer " + csv_name;
    // scores par test
    document.getElementById("score").innerHTML = "";
    var td = Array.from(new Set(listeTests.filter(t=>(t.type!='consigne')).map(t => (t.type_data))));
    td.forEach(x => (document.getElementById("score").innerHTML += strScores(x)));
    document.getElementById("score").innerHTML += "<br>Participant : " + listeTests[0].participant;
    document.getElementById("score").innerHTML += "<br>Début : " + listeTests[0].debut.toLocaleString();
    if(listeTests[listeTests.length-1].fin){
      document.getElementById("score").innerHTML += "<br>Fin : " + listeTests[listeTests.length-1].fin.toLocaleString();
      var duree = new Date(listeTests[listeTests.length-1].fin.getTime() - listeTests[0].debut.getTime());
      document.getElementById("score").innerHTML += "<br>Durée : " + duree.toISOString().substr(11, 8) ;
    }
  }
  // table récapitulative
  var trialtable = document.getElementById("trialtable");
  var colnames = [
    "participant","Date","Heure","sous_echelle","nom_var","num_question","question","response","RT1","RT2","juste"
  ];
  var csvContent = colnames.join(";") + "\n";
  trialtable.innerHTML="<thead><tr><th>"+ colnames.join("</th><th>")+"</th></tr></thead><tbody></tbody>";
  console.log(trialtable);
  document.getElementById("allCSV").href+= encodeURI(colnames.join(";")+"\n");
  for (var i=0; i< listeTests.length; i++) {
    if(listeTests[i].type!="consigne") {
      var infoligne=[];
      colnames.forEach(x => infoligne.push((listeTests[i][x] && listeTests[i][x].toLocaleString && (x!=="RT1") && (x!=="RT2")) ? listeTests[i][x].toLocaleString() : listeTests[i][x] ));
      trialtable.tBodies[0].innerHTML +="<tr><td>"+ infoligne.join("</td><td>") + "</td></tr>";
      document.getElementById("allCSV").href += encodeURI(infoligne.join(";") + "\n");
      csvContent += infoligne.join(";") + "\n";
    }
  }
  var blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  csvBlobUrl = URL.createObjectURL(blob);
  document.getElementById("allCSV").href = csvBlobUrl;


  if(listeTests[0].debut) {
    // backup localStorage
    var cjt = getCjtStorage();
    cjt.sessions.push(document.location.href + '_' + listeTests[0].debut.toLocaleString());
    cjt.testdata.push(listeTests);
    setCjtStorage(cjt);
    document.getElementById("cjtJSON").href += encodeURI(JSON.stringify(cjt) + "\n");
  } 
};

// en cas d'erreur de chargement
var errorload = function(e) {
  listeTests[currentTest].response = 'load error for ' + e.currentTarget.id + " : could not load " + e.currentTarget.getAttribute("xlink:href");
  endTest(e);
};
// en cas d'erreur autre
var errormsg = function(e, msg) {
  listeTests[currentTest].response = msg;
  endTest(e);
};
// scalevisibility('hidden') ou scalevisibility('visible')
var scalevisibility = function(visible) {
  block_or_none = (visible == 'hidden')?'none':'block';
  document.querySelectorAll(".sliderlabel").forEach(e => e.style.display = block_or_none)
  document.getElementById("scale").parentElement.style.display = block_or_none;
};
// début du trial à la fin de l'intertrial : noter le début et afficher le mot
var starttrial = function() {
  listeTests[currentTest].debut=new Date();
  listeTests[currentTest].Date = listeTests[currentTest].debut.toLocaleDateString();
  listeTests[currentTest].Heure = listeTests[currentTest].debut.toLocaleTimeString();
  document.getElementById("testscreen").hidden = false;
};
// opt out si réponse impossible aux questions
var optout = function(evt) {
  if (evt.currentTarget.checked) {
    listeTests[currentTest].response = 'checked';
    nextskip = listeTests.filter((e,i) => (e.type_data == listeTests[currentTest].type_data) && (i > currentTest)).length;
  } else {
    listeTests[currentTest].response = ''
    nextskip = 0;
  }
};
// définition de la fonction pour aller au trial suivant : gonext
var gonext = function(evt) {
  var startnext = new Date();
  var delai = intertrial;
  // En cas d'appel de gonext sans interaction du sujet (par ex console debug)
  if ( (currentTest > 0) && !listeTests[currentTest].hasOwnProperty('fin')) {
    listeTests[currentTest].fin = startnext;
    if(listeTests[currentTest].debut) {
      listeTests[currentTest].RT1 = listeTests[currentTest].fin.getTime() - listeTests[currentTest].debut.getTime();
    } 
  } else if ( (currentTest > 0) && listeTests[currentTest].hasOwnProperty('debut')) {
    listeTests[currentTest].RT2 = startnext.getTime() - listeTests[currentTest].debut.getTime();
  }
  // Temps entre l'apparition du mot et le clic sur suivant
  console.log("gonext : " + currentTest);
  document.getElementById("testscreen").hidden = true;
  // En cas d'optout on saute les questions du test courant
  currentTest = currentTest + 1 + nextskip;
  nextskip = 0;
  if (currentTest < listeTests.length) {
    // Il y a des questions réutilisées pour GOLD-MSI
    if ((listeTests[currentTest].type_data == 'GOLD-MSI') &&
        ( listeTests.filter(t => (t.num_question == listeTests[currentTest].num_question) && (t.response)).length > 0)) {
      // copie de la réponse déjà donnée et passage à la question suivante
      listeTests.filter(t => (t.num_question == listeTests[currentTest].num_question) && (t.response))
                .map( t => listeTests[currentTest].response = t.response)
      gonext();
      
    } else {
      // empecher zoom et defilements
      preventDefaultGestures = true;
      // masquer le titre, initialiser les échelles et les boutons
      title.hidden = true;
      document.getElementById("scale").value = 4;
      document.querySelectorAll('.btnstyle').forEach(d => d.className='btnstyle');
      document.getElementById("question").innerHTML = listeTests[currentTest].question;
      if (listeTests[currentTest].type=="consigne") {
        // pour les consignes, masquer l'échelle 
        scalevisibility("hidden");
        // pour les consignes, pas de délai
        delai = 0;
        document.getElementById("OKnext").disabled = (listeTests[currentTest].type_data=="Merci");
        if (listeTests[currentTest].sous_echelle=="Titre") {
          // titre centré
          document.getElementById("question").className = "slidert";
          // modification du titre en fonction du test si c'est le titre par défaut
          if (document.title == "Échelle") {
            document.title = listeTests[currentTest].type_data;
          }
        } else {
          // texte long aligné à gauche
          document.getElementById("question").className = "sliderq";
        }
    } else if (listeTests[currentTest].type=="optout") {
      // pour opt out, masquer l'échelle 
      scalevisibility("hidden");
      // pas de délai
      delai = 0;
      document.getElementById("OKnext").disabled = false;
      // gestion optout
      document.querySelectorAll('#question input[type="checkbox"]').forEach(e => e.addEventListener('click', optout));
      } else {
        // pour les questions, montrer l'échelle 
        scalevisibility("visible");
        document.getElementById("OKnext").disabled = true;
        document.getElementById("scale").classList.add('untouched');
        document.getElementById("question").className = "sliderqm";
        if (listeTests[currentTest].reponse1) {
          document.getElementById("reponse1").innerHTML = listeTests[currentTest].reponse1;
          document.getElementById("reponse2").innerHTML = listeTests[currentTest].reponse2;
          document.getElementById("reponse3").innerHTML = listeTests[currentTest].reponse3;
          document.getElementById("reponse4").innerHTML = listeTests[currentTest].reponse4;
          document.getElementById("reponse5").innerHTML = listeTests[currentTest].reponse5;
          document.getElementById("reponse6").innerHTML = listeTests[currentTest].reponse6;
          document.getElementById("reponse7").innerHTML = listeTests[currentTest].reponse7;
        }
      }
    
      // couleur de fond d'écran en fonction du test
      if (listeTests[currentTest].type_data) {
        document.body.className = listeTests[currentTest].type_data.replace(/[0-9]*/,"");
      } else {
        document.body.className = "";
      }
      // c'est parti
      setTimeout(starttrial, delai);
      if (listeTests[currentTest].type_data=="Merci") {
        // laisser 30s pour rendre la tablette avant de consulter les résultats
        setTimeout( _ => {document.getElementById('OKnext').disabled = false;} , 30000);
      }
    }
  } else {
    // c'est fini
    endTest();
  } 
};

// Reprendre (apres interruption prolongee)
var reprendre = function() {
  currentTest = currentTest - 1;
  document.getElementById("pausescreen").hidden = true;
  document.getElementById("testscreen").hidden = false;
  gonext();
};

// Mettre en pause (si interruption prolongee)
var pause = function() {
  document.getElementById("reprendre").addEventListener('click', reprendre, {once: true, capture: true});
  document.getElementById("terminer").addEventListener('click', endTest, {once: true, capture: true});
  document.getElementById("testscreen").hidden = true;
  document.getElementById("pausescreen").hidden = false;
};

// Si le participant quitte l'application, gérer la reprise
var onVisibilityChange = function(e) {
  var now = new Date();
  var cjt = getCjtStorage();
  if (document.visibilityState === 'hidden') {
    if (currentTest !== -1) {
      // Le participant a commencé à répondre, logger la pause
      if (!cjt.log) {
        cjt.log = [];
      }
      cjt.log.push({'pause': now, 'session' : currentTest});
    }
  } else {
    // VisibilityState != hidden : on reprend en affichant une pause
    if (currentTest !== -1) {
       // Le participant a commencé à répondre, logger la reprise
      if (!cjt.log) {
        cjt.log = [];
      }
      cjt.log.push({'reprise': now, 'session' : currentTest});
      if ( ! document.getElementById('testscreen').hidden ) {
        pause();
      }
    }
  }
  // Enregistrer
  setCjtStorage(cjt);
}

// Verifier que le sujet est bien actif (absence d'interruption prolongee)
var checkTimeout = function() {
  if ( !document.getElementById("testscreen").hidden ) {
    if (currentTest>=0 && currentTest < listeTests.length && listeTests[currentTest].debut ) {
      datenow =  new Date();
      elapsed = datenow.getTime() - listeTests[currentTest].debut.getTime();
      if (elapsed > maxwait) {
        pause();
      }
    } 
  }
};
// lecture ou initialisation des derniers carrés latins utilisés pour cette condition et cette longueur
// l'idée est que les ordres s'équilibrent sur n participants
// si le participant 1 voit 0 1 2
//    le participant 2 voit 1 2 0
//    le participant 3 voit 2 0 1
var lecture_carre_latin = function(cnd, n_cnd) {
  var cjt = getCjtStorage();
  // s'il n'y a pas encore de carré latin en mémoire, inititalisation vide
  if (!cjt.CL) {
    cjt.CL = {};
  }
  // s'il n'y a pas ou plus de carré latin à utiliser pour cette condition et cette longueur, en générer un 
  if (!cjt.CL.hasOwnProperty(cnd + n_cnd) || cjt.CL[cnd + n_cnd].length === 0) {
    cjt.CL[cnd + n_cnd] = genereCarreLatin(n_cnd, false);
  }
  var ordre = cjt.CL[cnd + n_cnd].pop();
  setCjtStorage(cjt);
  return(ordre);
};
// sequence de k la plus longue dans seq (parcours en calculant [max jusqu'ici, longeur actuelle])
var seq_max_len = function(seq,k) {
  return(seq.reduce((a,b) => (b === k) ? [a[1]==a[0] ? (a[1]+1) : a[0], a[1]+1]: [a[0], 0], [0, 0])[0]);
};
// vérifie si on n'a pas de séquence trop longue
var seq_max_ok = function(seq) {
  return(Object.keys(seqMax).every(k => seq_max_len(seq,k) <= seqMax[k]));
};
// randomisation inter condition (l'ordre intra restant fixe)
var randomise_inter_condition = function() {
  var rndcnd = Object.keys(seqMax);
  var idx_rnd = listeTests.map((t,i) => rndcnd.indexOf(t.sous_echelle)>=0 ? i : -1).filter(i => i>=0);
  var cnds_ini = idx_rnd.map(idx => listeTests[idx].sous_echelle);
  // rangement par type de condition {'rappel': [ objet1, objet2, ...], 'nouveau': [...], ...}
  var val_ini = cnds_ini.reduce((a, b, i) => (a[b] ? a[b].push(listeTests[idx_rnd[i]]) : a[b]=[listeTests[idx_rnd[i]]]) && a, {});
  var cnds_new = permutation(cnds_ini.length).map(i => cnds_ini[i]);
  var essais = 1;
  var essais_max = 1e4
  while (!seq_max_ok(cnds_new) && essais <= essais_max) {
    cnds_new = permutation(cnds_ini.length).map(i => cnds_ini[i]);
    essais++; 
  }
  // avertir si la randomisation est incompatible avec les critères
  if (essais > essais_max) errormsg('randomisation incompatible');
  // copie des items dans le nouvel ordre
  cnds_new.forEach((k,i) => listeTests[idx_rnd[i]] = val_ini[k].shift());
};

// randomisation de l'ordre des mots au sein d'une même condition
var randomise_par_condition = function(cnd) {
  var idx_cnd = listeTests.map((t,i) => t.sous_echelle===cnd ? i : -1).filter(i => i>=0);
  var n_cnd = idx_cnd.length;
  var ordre = lecture_carre_latin(cnd, n_cnd);
  // condition réordonnée
  var shuffled_cnd = ordre.map(i => listeTests[idx_cnd[i]]);
  idx_cnd.forEach((idx,i) => listeTests[idx] = shuffled_cnd[i]);
};
// randomiser l'ordre de présentation des test 
var randomiser = function() {
  // sous échelles à randomiser
  let rndcnd = Object.keys(seqMax);
  if (rndcnd.length > 0 ) {
    rndcnd.forEach(e => randomise_par_condition(e));
  }
  randomise_inter_condition();
};
// lire le code participant et commencer l'essai
var commencer = function() {
  if (aRandomiser === 'oui') { randomiser(); }
  listeTests.forEach(x => x.participant = document.getElementById("participant_code").value);
  console.log(listeTests[0].participant);
  // masquer le clavier et le formulaire, configurer le style d'échelle, afficher le test
  document.activeElement.blur();
  document.getElementById("infosuj").hidden = true;
  document.getElementById("testscreen").className = scaleStyle;
  document.getElementById("testscreen").hidden = false;
  // verifier l'absence d'interruption prolongee
  checkTimeoutInterval = setInterval(checkTimeout,1000);
  // premier trial
  gonext();
  // renvoyer false pour eviter le rechargement de la page a la soumission du formulaire
  return(false); 
};

/*
 * Teste si un sous-test est demandé dans l'adresse (non implémenté)
 */
var testeAdressSousTest = function(adress) {
    document.title = "Échelle"; 
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        // demander la version
        navigator.serviceWorker.controller.postMessage('version');
    } else {
        document.getElementById("title").insertAdjacentText("afterend", "Absence de contrôle du cache\n");
    }
};

/*
 * Tests infos codees dans l'adresse et le protocole
 */
var testeAdress = function() {
    var protocol=document.location.protocol;
    var adress=document.location.search;

    testeAdressSousTest(adress);
    // icone de bureau sur l'iPad malgré le certificat autosigné si IP qui commence par 1 (ex. 10.*.*.*, 192.168.*.*)
    document.querySelector('link[rel="apple-touch-icon"]').href = document.querySelector('link[rel="apple-touch-icon"]').href.replace('https://1','http://1')
};
// changement de questionnaire
async function changeQuestions(e) {
  if (e && e.target && e.target.files && e.target.files.length === 1) {
    console.log(e.target.files[0]);
    var txt = await e.target.files[0].text();
    var csv_lines = txt.replaceAll ? txt.replaceAll('\r','').split('\n') : txt.split('\r').join('').split('\n');
    // Il y a des ';' dans la consigne protégés par des guillemets droits '"'
    // On va donc retirer ces guillemets quand ils servent à protéger des ';' mais les conserver
    // quand ils sont dédoublés et choisir un autre séparateur moins susceptible de se trouver dans les consignes : '\x1F' ou ''
    // 'toto;"tata;titi";tutu;tonton "" toutou' -> 'tototata;tititututonton " toutou'
    csv_lines = csv_lines.map(e => e.replaceAll && e.replaceAll(/(("(.*?)")|([^;]*))(;|$)/gm,"$3$4\x1F").replaceAll('""','"').replace(/\x1F$/,'') || e.split(';').join('\x1F'));
    csv_header = csv_lines.shift();
    // les noms des champs sont dans la 1ère ligne, séparés par des \x1F 
    csv_colnames = csv_header.split('\x1F').map(e => e || 'dummy');
    // pour chaque ligne, les valeurs sont séparées par des \x1F 
    // on les regroupe dans un objet
    listeTests = csv_lines.map(q => (Object.assign(...csv_colnames.map((col,i) => ({[col]: q.split('\x1F')[i]})))));
    // gestion des doubles guillemets à conserver en simple si pas de replaceAll
    if (! ''.replaceAll) {
      listeTests.filter(t=>(t.question[0]==='"') && (t.question[t.question.length - 1]==='"'))
                .forEach(t => t.question = t.question.split('"')
                                                      .map((e,i,a)=>(e==='') && (i>0) && (i+1< a.length) && '"' || e)
                                                      .join('')) 
    }
    // Faut-il randomiser ?
    listeTests.filter(t=>t.type_data==='randomiser').forEach(t => aRandomiser=t.sous_echelle);
    // Faut-il rapporter les scores ?
    listeTests.filter(t => t.type_data === 'score').forEach(t => scoresARapporter = t.sous_echelle);
    // Lecture des seqMax pour la randomisation
    listeTests.filter(t=> t.type_data==='seq_max').forEach(t => seqMax[t.sous_echelle]=t.num_question);
    // Lecture du style d'affichage (boutons ou échelle)
    listeTests.filter(t => t.type_data==='style').forEach(t => scaleStyle = t.sous_echelle==='boutons'? 'btnstyle' : 'default');
    listeTests = listeTests.filter(t => (t.question));
    if(document.getElementById("cacheinfo")) {
      document.getElementById("cacheinfo").remove();
    } 
    var cjt = getCjtStorage();
    cjt.questions = { 
      'filename': e.target.files[0].name, 
      'listeTests': listeTests,
      'seqMax': seqMax,
      'scaleStyle': scaleStyle
    };
    setCjtStorage(cjt);
  }
  
}
// s'il n'y a pas de mise a jour, charger le test
var onCacheOK = function() {
  // Verifier s'il y a des questions enregistrees
  var cjt = getCjtStorage();
  if (cjt.questions) {
    document.getElementById("selectQ").defaultValue = cjt.questions.filename;
    document.getElementById("selectQ").insertAdjacentHTML("afterend", 
    "<div id='cacheinfo'>En mémoire : " + cjt.questions.filename + "</div>");
    listeTests = cjt.questions.listeTests;
    seqMax = cjt.questions.seqMax;
    scaleStyle = cjt.questions.scaleStyle;
  }
  // si le sous-test est specifie, adapter la liste des tests (non implémenté)
  testeAdress();
  // lorsqu'on clique dessus enregistrer la réponse
  if( 'ontouchstart' in window) {
    document.getElementById("scale").addEventListener('touchstart', setinfotrial, true);
  } else {
    document.getElementById("scale").addEventListener('mousedown', setinfotrial, true);
  }
  document.getElementById("scale").addEventListener('change', setinfotrial, true);
  document.getElementById("scale").addEventListener('input', setinfotrial, true);
  document.getElementById("OKnext").disabled = true;
  document.getElementById("OKnext").addEventListener('click', gonext, true);
  document.getElementById("selectQ").addEventListener('change', changeQuestions, false);

  // Si le participant quitte l'application, mettre en pause
  document.addEventListener("visibilitychange", onVisibilityChange);

  if (document.getElementById("infosuj").hidden) {
    // Le lancement est manuel depuis la page infosuj sauf si elle est masquée
    commencer();
  }
}
// log message from serviceWorker
var logMsg = function(evt) {
  console.log(evt);
  if (evt.data) {
    if (evt.data.indexOf('version:')==0) {
      document.getElementById("title").innerHTML = document.getElementById("title").innerHTML.replace(/\( version: [^\)]*\)|$/, " ( "+ evt.data + " )");
    } else {
      document.getElementById("title").insertAdjacentText("afterend",evt.data + "\n");
    }
  } else if (evt.type == "controllerchange") {
    if (navigator.serviceWorker.controller) {
        // demander la version
        navigator.serviceWorker.controller.postMessage('version');
    } else {
      document.getElementById("title").insertAdjacentText("afterend", 
      "Un changement de contrôleur est intervenu, mais le contrôleur n'est pas défini.\n");
    }
    // en cas de changement de contrôleur, s'il n'y a pas un test en cours, mieux vaut recharger la page
    if (currentTest <0) {
      document.getElementById("infosuj").hidden = true;
      endTest(evt);
    }
    
  } else {
    document.getElementById("title").insertAdjacentText("afterend", "! ! ! ! ! "+ JSON.stringify(evt) + " ! ! ! ! !\n");
  }
};

// cette fonction (window.onload) s'exécute lorsque la page est chargée
window.onload = function() {
  // Mettre a jour l'adresse pour nextsuj
  document.getElementById("nextsuj").href = document.location.href;
  // Nettoyer l'URL blob AVANT de recharger la page pour un nouveau test
  document.getElementById("nextsuj").addEventListener('click', function() {
    if (csvBlobUrl) {
      URL.revokeObjectURL(csvBlobUrl);
      csvBlobUrl = null;
    }
  });
  // gestion du cache
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', logMsg);
    navigator.serviceWorker.addEventListener('error', logMsg);
    navigator.serviceWorker.addEventListener('controllerchange', logMsg);
    // skip le cache HTTP du navigateur, c'est le sw qui gerera le cache
    navigator.serviceWorker.register('sw.js',{updateViaCache: 'none'}).then(onCacheOK);
  } else {
    document.getElementById("title").insertAdjacentText("afterend", "! ! ! ! ! Pas d'utilisation hors ligne possible ! ! ! ! !\n");
    onCacheOK();
  }
};

