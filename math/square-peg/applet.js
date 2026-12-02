

//////////////////// Canvas /////////////////////

var root;

//The following is the canvas that is seen in the browser:
var canvasDOM; 
var contextDOM; 

//The following is the buffer canvas that we draw to.
//Once drawing is finished, simply call canvasDOMUpdate() to show what was drawn.
//This is my way to do dubble buffering. Is there a better way?
var canvas; 
var context; 


var doubleBuffering = false;



function canvasDOMUpdate() {
  if (doubleBuffering)
    contextDOM.drawImage(canvas, 0, 0);
}


//////////////////// Klasse Punkt /////////////////////

function Punkt(x,y) {
  this.x = x;
  this.y = y;
  this.bewegt = true;
  
  this.toString = function() {
    return "("+this.x+";"+this.y+")";
  };
}

dreheANeunzigGradUmBUndSkaliere = function(PunktA, PunktB, faktor) {
  return new Punkt(PunktB.x+faktor*(PunktB.y-PunktA.y),PunktB.y+faktor*(PunktA.x-PunktB.x));    	   
};
  
dreheAMinusNeunzigGradUmBUndSkaliere = function(PunktA, PunktB, faktor) {
  return new Punkt(PunktB.x+faktor*(-PunktB.y+PunktA.y),PunktB.y+faktor*(-PunktA.x+PunktB.x));    	   
};

//////////////////// Klasse Kante /////////////////////

function Kante(PunktA, PunktB, PunktIndexA, PunktIndexB) {
  this.A = PunktA; //Randpunkt 1
  this.B = PunktB; //Randpunkt 2
  this.indexA = PunktIndexA; //naehester vom Benutzer gesetzter Punkt 1 (i.A. kein Randpunkt!)
  this.indexB = PunktIndexB; //naehester vom Benutzer gesetzter Punkt 2 (i.A. kein Randpunkt!)
  this.bewegt = true;
}

//////////////////// Klasse Quadrat /////////////////////

function Quadrat(PunktA, PunktB, PunktC, PunktD, KanteIndexKa, KanteIndexKb, KanteIndexKc, KanteIndexKd) {
  this.A = PunktA; //Ecke vom Quadrat
  this.B = PunktB;
  this.C = PunktC;
  this.D = PunktD;
  this.indexKa = KanteIndexKa; //Referenz auf die Kante, die den Punkt A enthaelt.
  this.indexKb = KanteIndexKb;
  this.indexKc = KanteIndexKc;
  this.indexKd = KanteIndexKd;
}

//////////////////// Das eigentliche Square Peg Programm /////////////////////

var punktRadius                   = 3;
var selektierRadius               = 10;
var selektierRadiusKurve          = 30;
    
var colorHinterhintergrund        = '#dcdcfa';
var colorHintergrund              = '#e6e6ff';
var colorPunkte                   = '#d26464';
var colorKurve                    = '#b4b4fa';
var colorQuadrat                  = '#fa6464';
var colorSelektierterPunkt        = '#b4c8f0';
var colorSelektierteKanten        = '#50648c';
var colorBewegen                  = '#f0f0f0';
    
var splineSteps                   = 10; //10;
    
var sichBewegenderPunkt                 = -1;
var punktInDerNaeheDerMaus              = -1;
var endpunktADerKanteInDerNaeheDerMaus  = null;
var mausX                               = 0;
var mausY                               = 0;
    
var minX                             = -10;
var minY                             = -10;
var maxX                             = 10;
var maxY                             = 10;
    
var seitenVerhaeltnis                = 1;
    
var punkte                           = []; //die gegebenen Punkte
var kanten                           = []; //die Kurve die duch die Punkte geht
var quadrate                         = []; //die Quadrate die auf der Kurve liegen
    
var initialisiert                    = false;
    
var mausX                            = 0;
var mausY                            = 0;
    
function init() {
  ladeStandardPunktKonfiguration();
  initialisiert = true;
  paint();
}

function ladeStandardPunktKonfiguration() {
  punkte = [];
  punkte.push(new Punkt(5,5));
  punkte.push(new Punkt(8,2));
  punkte.push(new Punkt(2,3));
  kanten = [];
  quadrate = [];
  fangePunkte();
  berechneKurve(false);
  berechneQuadrate(false);
}

function paint() {
  //antialiasing is automatisch
  var P;
  var K;
  var Q;
  
  var normalColors = $("#selectColors").val() == "normal";
  
  context.lineWidth = normalColors ? 2 : 2;
  context.fillStyle = normalColors ? colorHintergrund : "#fff";
  context.fillRect(0,0,canvasDOM.width,canvasDOM.height);

  
  
  for (var i=0; i<punkte.length; i++) {
    P = punkte[i];
    context.beginPath();
    context.arc(koordinatenInPixelX(P.x), koordinatenInPixelY(P.y), punktRadius, 0, 2 * Math.PI, false);
    context.fillStyle = colorPunkte;
    context.fill();
    //context.lineWidth = 1;
    //context.strokeStyle = '#003300';
    //context.stroke();
  }

  
  
  
  
  //Ggf. selektierten Punkt zeichnen:
  if (sichBewegenderPunkt!=-1) {
    P = punkte[sichBewegenderPunkt];
    context.beginPath();
    context.arc(koordinatenInPixelX(P.x), koordinatenInPixelY(P.y), selektierRadius, 0, 2 * Math.PI, false);
    context.strokeStyle = colorBewegen;
    context.stroke();
  } else 
  if (punktInDerNaeheDerMaus!=-1) {
    P = punkte[punktInDerNaeheDerMaus];
    context.beginPath();
    context.arc(koordinatenInPixelX(P.x), koordinatenInPixelY(P.y), selektierRadius, 0, 2 * Math.PI, false);
    context.strokeStyle = colorSelektierterPunkt;
    context.stroke();
  }


  
  //Spline zeichnen:
  for (var i=0; i<kanten.length; i++) {
    K = kanten[i];
    context.beginPath();
    if (K.indexA!=endpunktADerKanteInDerNaeheDerMaus ||
        sichBewegenderPunkt != -1 ||
        punktInDerNaeheDerMaus != -1)
      context.strokeStyle = normalColors ? colorKurve : "#555";
    else
      context.strokeStyle = colorSelektierteKanten;
    context.moveTo(koordinatenInPixelX(K.A.x),koordinatenInPixelY(K.A.y));
    context.lineTo(koordinatenInPixelX(K.B.x),koordinatenInPixelY(K.B.y));
    context.stroke();
  }
            
  //Quadrate zeichnen:
  for (var i=0; i<quadrate.length; i++) {
    Q = quadrate[i];
    context.beginPath();
    context.strokeStyle = normalColors ? colorQuadrat : "#252";
    context.moveTo(koordinatenInPixelX(Q.A.x),koordinatenInPixelY(Q.A.y));
    context.lineTo(koordinatenInPixelX(Q.B.x),koordinatenInPixelY(Q.B.y));
    context.lineTo(koordinatenInPixelX(Q.C.x),koordinatenInPixelY(Q.C.y));
    context.lineTo(koordinatenInPixelX(Q.D.x),koordinatenInPixelY(Q.D.y));
    context.lineTo(koordinatenInPixelX(Q.A.x),koordinatenInPixelY(Q.A.y));
    context.stroke();
    //LabelOutput.setText("Quadrate: "+quadrate.size());
    //LabelOutput.setText(punkte.toString());
  } 
}

// Array Remove - By John Resig (MIT Licensed)
Array.prototype.remove = function(from, to) {
  var rest = this.slice((to || from) + 1 || this.length);
  this.length = from < 0 ? this.length + from : from;
  return this.push.apply(this, rest);
};

function mousePressed(event) {

  //debugMessage(event.button);

  var i = ermittlePunktInDerNaeheDerMaus();
  if (event.button === 0) {
    //Linke Maustaste gedrückt:
    //Bewegen oder Hinzufügen eines Punktes:
    if (i!=-1)
      sichBewegenderPunkt = i;
    else {
      sichBewegenderPunkt = neuerPunkt(pixelInKoordinatenX(mausX),pixelInKoordinatenY(mausY));
    }
    paint();
  } else
  if (event.button === 2) {
    //Rechte Maustaste gedrückt:
    //Löschen eines Punktes:
    if (i!=-1 && punkte.length>=4) {
      //punkte.get((i-1)%(punkte.size())).bewegt = true;
      punkte[i].bewegt = true; //wird fuer die anliegenden Kanten gebraucht
      punkte[(i+1)%(punkte.length)].bewegt = true;
      punkte.remove(i);
      sichBewegenderPunkt = -1;
      punktInDerNaeheDerMaus = -1;
      berechneKurve(false);
      berechneQuadrate(false);
      paint();
    }                                                      
  }
}
    
function mouseMoved(event) {
  var neuZeichnen = false;


  determineMousePosition(event);

  //debugMessage(pixelInKoordinatenX(mausX)+" "+pixelInKoordinatenY(mausY));
  
  if (sichBewegenderPunkt!=-1) {
    var P = punkte[sichBewegenderPunkt];
    Q = P;
    R = {x: P.x, y: P.y};
    P.x = pixelInKoordinatenX(mausX);
    P.y = pixelInKoordinatenY(mausY);
    P.bewegt = true;
    //debugMessage("Punkt bewegt sich:"+P+Q+R.x);
    berechneKurve(false);
    berechneQuadrate(false);
    neuZeichnen = true;
  } else {
    var P = ermittlePunktInDerNaeheDerMaus();
    if (P!=punktInDerNaeheDerMaus) {
      punktInDerNaeheDerMaus = P;    
      neuZeichnen = true;                    
    }
  }
            
  //Falls andere Kante selektiert wurde, neuzeichnen:
  var Palt = endpunktADerKanteInDerNaeheDerMaus;
  ermittleKanteInDerNaeheDerMaus();
  if (Palt!=endpunktADerKanteInDerNaeheDerMaus)
    neuZeichnen = true;
            
  if (neuZeichnen)
    paint();
}
    
function mouseReleased(event) {
  sichBewegenderPunkt = -1;
  if ($("#checkboxCatchPoints").is(':checked'))
    fangePunkte();
  paint();
}

/**
 * Ermittelt den Index des Punktes der der Maus am nähesten liegt,
 * sofern einer in der Nähe (selektierRadius) liegt.
 * Liegt kein Punkt in der Nähe, wird -1 zurückgegeben.
 **/
function ermittlePunktInDerNaeheDerMaus() {
  var besterPunkt = -1;
  var besterAbstand = selektierRadius*selektierRadius+1;
  var abstand;
  var P;
  for (var i=0; i<punkte.length; i++) {
    P = punkte[i];
    abstand = (koordinatenInPixelX(P.x)-mausX)*(koordinatenInPixelX(P.x)-mausX)+
              (koordinatenInPixelY(P.y)-mausY)*(koordinatenInPixelY(P.y)-mausY);
    if (abstand < besterAbstand) {
      besterAbstand = abstand;
      besterPunkt = i;
    }
  }              
  return besterPunkt;
}
    
function ermittleKanteInDerNaeheDerMaus() {
  var besteKante = null;
  var besterAbstand = selektierRadiusKurve;
  var abstand;
  var ax, ay, bx, by;
  var K = null;
  endpunktADerKanteInDerNaeheDerMaus = null;
  for (var i=0; i<kanten.length; i++) {
    K = kanten[i];
    ax = koordinatenInPixelX(K.A.x);
    ay = koordinatenInPixelY(K.A.y);
    bx = koordinatenInPixelX(K.B.x);
    by = koordinatenInPixelY(K.B.y);
    var lambda = (mausX-ax)*(bx-ax)+(mausY-ay)*(by-ay);
    if (lambda<0) 
      abstand = (ax-mausX)*(ax-mausX)+(ay-mausY)*(ay-mausY);
    else if (lambda > (bx-ax)*(bx-ax)+(by-ay)*(by-ay))
      abstand = (bx-mausX)*(bx-mausX)+(by-mausY)*(by-mausY);
    else 
      abstand = (Math.abs((ax-mausX)*(by-ay)+(ay-mausY)*(ax-bx))/Math.sqrt((ax-bx)*(ax-bx)+(ay-by)*(ay-by))); 
    if ((abstand < besterAbstand) || (besterAbstand==-1)) {
      besterAbstand = abstand;
      besteKante = K;
    }
  }
  if (besteKante==null)
    endpunktADerKanteInDerNaeheDerMaus = null;
  else
    endpunktADerKanteInDerNaeheDerMaus = besteKante.indexA;
  return besteKante;
}

//Berechnung des Splines aus den gegebenen Punkten
function berechneKurve(allesNeu) {
  var kante;
  var A, B;
  var n = punkte.length;
  
  var smoothness = $("#selectSmoothCurve").val(); 
  
  if (smoothness=="smooth") {
    //debugMessage("Draw Smooth Curve");
    //glatte Kurve
    if (kanten == undefined)
      kanten = [];
    //Fuer jeden bewegten Punkt, markiere auch dessen Nachbarn als bewegt:
    for (var i=1; i<n; i++)
      if (punkte[i].bewegt)
        punkte[i-1].bewegt = true;
    for (var i=n-2; i>=0; i--)
      if (punkte[i].bewegt)
        punkte[i+1].bewegt = true;
    if (punkte[0].bewegt)
      punkte[n-1].bewegt = true;
    if (punkte[n-1].bewegt)
      punkte[0].bewegt = true;
    //Loesche alle Kanten die der Benutzer bewegt hat:
    for (var i=kanten.length-1; i>=0; i--) {
      kante = kanten[i];
      if (kante.indexA.bewegt || kante.indexB.bewegt || allesNeu) {
        kante.bewegt = true; //wird benoetigt fuer die Quadrate, die an dieser Kante liegen
        kanten.remove(i);                       
      }
    }
    for (var i=0; i<n; i++) {
      A = punkte[i];
      B = punkte[(i+1)%n];
      if (A.bewegt || B.bewegt || allesNeu) {
        var streckenZug = new Array(splineSteps+1);
        for (var k=0; k<=splineSteps; k++) {
          var t = k/splineSteps;
          var c = new Array(4);
          c[0] = (((-t+3)*t-3)*t+1)/6;
          c[1] = (((3*t-6)*t)*t+4)/6;
          c[2] = (((-3*t+3)*t+3)*t+1)/6;
          c[3] = (t*t*t)/6;
          streckenZug[k] = new Punkt(0,0);
          for (var j=0; j<4; j++) {
            streckenZug[k].x += c[j] * punkte[(i+j+n-1)%n].x;
            streckenZug[k].y += c[j] * punkte[(i+j+n-1)%n].y;
          } 
        }
        for (var k=0; k<splineSteps; k++)
          kanten.push(new Kante(streckenZug[k],streckenZug[k+1],A,B));
      }
    }
  } else
  if (smoothness=="polygon") {
    //debugMessage("Draw Polygon");
    //Polygon
    if (kanten == undefined)
      kanten = [];
    //Loesche alle Kanten die der Benutzer bewegt hat.
    for (var i=kanten.length-1; i>=0; i--) {
      kante = kanten[i];
      if (kante.indexA.bewegt || kante.indexB.bewegt || allesNeu) {
        kante.bewegt = true; //wird benoetigt fuer die Quadrate, die an dieser Kante liegen
        kanten.remove(i);                       
      }
    }
    for (var i=0; i<n; i++) {
      A = punkte[i];
      B = punkte[(i+1)%n];
      if (A.bewegt || B.bewegt || allesNeu) 
        kanten.push(new Kante(A,B,A,B));
    }
  }
  //Koennen jetzt Punkte auf nicht-bewegt setzen, da Kanten aktualisiert wurden:
  for (var i=0; i<n; i++) 
    punkte[i].bewegt = false;
}
    
  
//Berechnet die Maße des Koordinatensystems, so dass alle Punkte eingefangen werden
function fangePunkte() {
  if (punkte.length==0) {
    minX = -10;
    minY = -10;
    maxX = 10;
    maxY = 10;                      
  } else {
    var P = punkte[0];
    minX = P.x;
    minY = P.y;
    maxX = P.x;
    maxY = P.y;
    for (var i=0; i<punkte.length; i++) {
      P = punkte[i];
      if (minX > P.x) minX = P.x;
      if (minY > P.y) minY = P.y;
      if (maxX < P.x) maxX = P.x;
      if (maxY < P.y) maxY = P.y;
    }
    if (minX==maxX) {
      minX -= 10;
      maxX += 10;
    } else {
      var d=(maxX-minX)*0.1;
      minX -= d;
      maxX += d;
    }                              
    if (minY==maxY) {
      minY -= 10;
      maxY += 10;
    } else {
      var d=(maxY-minY)*0.1;
      minY -= d;
      maxY += d;
    }              
  }
  //Verhaeltnis dem Fenster anpassen:
  //if (!initialisiert) return; //sonst schlaegt getWidth() und getHeight() fehl!
  var faktor = canvasDOM.width/canvasDOM.height/(maxX-minX)*(maxY-minY);
  if (faktor>1) {
    var d=(maxX-minX)*(faktor-1)/2;
    maxX += d;
    minX -= d;                   
  } else {
    var d=(maxY-minY)*(1/faktor-1)/2;
    maxY += d;
    minY -= d;                   
  }
}

function berechneQuadrate( allesNeu) {
  if (quadrate == undefined || allesNeu)
    quadrate = [];
  var m = kanten.length;
  var Ki, Kj, Kk, Kl;
  var P1, P2, P3, P4;
  var Q;
  var mx, Mx, my, My;
  var A1, A2, A3, A4;
  var b1, b2;
  var alpha, beta, gamma, delta;
  var det;
  var eps = 0.0000001;
  var seitenVerhaeltnisse;
  if (seitenVerhaeltnis==1.0)
    seitenVerhaeltnisse = [seitenVerhaeltnis];
  else
    seitenVerhaeltnisse = [seitenVerhaeltnis, 1.0/seitenVerhaeltnis];
  //Loesche Quadrate, die auf bewegten Kanten liegen:
  for (var i=quadrate.length-1; i>=0; i--) {
    Q = quadrate[i];
    if (Q.indexKa.bewegt || Q.indexKb.bewegt || Q.indexKc.bewegt || Q.indexKd.bewegt)
      quadrate.remove(i);
  }        
  //Finde neue Quadrate/Rechtecke:
  seitenVerhaeltnisse.forEach(function(r) {
    for (var i=0; i<m; i++) {
      Ki = kanten[i];
      if (Ki.bewegt || allesNeu) {
        for (var j=0; j<m; j++) {
          Kj = kanten[j];
          for (var k=0; k<m; k++) {
            Kk = kanten[k];
            //Pruefe zuerst, ob es moeglicherweise ein gleichschenkliges Dreieck 
            //auf diesen drei Kanten geben kann: (ggf. gibt es ein einfaches Hindernis: wir testen ob die Kante Kk die Boundingbox von der Drehung von Ki um alle Punkte von Kj schneidet) 
            P1 = dreheAMinusNeunzigGradUmBUndSkaliere(Ki.A,Kj.A,r);
            P2 = dreheAMinusNeunzigGradUmBUndSkaliere(Ki.A,Kj.B,r);
            P3 = dreheAMinusNeunzigGradUmBUndSkaliere(Ki.B,Kj.A,r);
            P4 = dreheAMinusNeunzigGradUmBUndSkaliere(Ki.B,Kj.B,r);
            mx = Math.min(P1.x,Math.min(P2.x,Math.min(P3.x,P4.x)));
            my = Math.min(P1.y,Math.min(P2.y,Math.min(P3.y,P4.y)));
            Mx = Math.max(P1.x,Math.max(P2.x,Math.max(P3.x,P4.x)));
            My = Math.max(P1.y,Math.max(P2.y,Math.max(P3.y,P4.y)));
            if ((Kk.A.x>=mx || Kk.B.x>=mx) &&
                (Kk.A.y>=my || Kk.B.y>=my) &&
                (Kk.A.x<=Mx || Kk.B.x<=Mx) &&
                (Kk.A.y<=My || Kk.B.y<=My)) {
              //Test ueberstanden, ggf. gibt es also ein Quadrat mit den ersten drei Ecken auf Ki, Kj und Kk.
             for (var l=0; l<m; l++) {
               //Testen ob mindestens drei verschiedene Kanten vorkommen:
               if ((i!=j && i!=k && j!=k) ||
                   (i!=j && i!=l && j!=l) ||
                   (i!=k && i!=l && k!=l) ||
                   (j!=k && j!=l && k!=l)) {
                 Kl = kanten[l];
                 //Mache den gleichen Test nochmal:
                 P1 = dreheAMinusNeunzigGradUmBUndSkaliere(Kj.A,Kk.A,1/r);
                 P2 = dreheAMinusNeunzigGradUmBUndSkaliere(Kj.A,Kk.B,1/r);
                 P3 = dreheAMinusNeunzigGradUmBUndSkaliere(Kj.B,Kk.A,1/r);
                 P4 = dreheAMinusNeunzigGradUmBUndSkaliere(Kj.B,Kk.B,1/r);
                 mx = Math.min(P1.x,Math.min(P2.x,Math.min(P3.x,P4.x)));
                 my = Math.min(P1.y,Math.min(P2.y,Math.min(P3.y,P4.y)));
                 Mx = Math.max(P1.x,Math.max(P2.x,Math.max(P3.x,P4.x)));
                 My = Math.max(P1.y,Math.max(P2.y,Math.max(P3.y,P4.y)));
                 if ((Kl.A.x>=mx || Kl.B.x>=mx) &&
                     (Kl.A.y>=my || Kl.B.y>=my) &&
                     (Kl.A.x<=Mx || Kl.B.x<=Mx) &&
                     (Kl.A.y<=My || Kl.B.y<=My)) {
                   //Test wieder ueberstanden, ggf. gibt es also ein Quadrat mit den vier Ecken auf Ki, Kj, Kk und Kl.
                   //Loese Gleichungssystem:
                   // ( A1  A2 ) (alpha)  =  (b1)
                   // ( A3  A4 ) (beta )  =  (b2) 
                   A1 = r*((Kk.A.x-Kk.B.x)*(Ki.A.x-Ki.B.x) + (Kk.B.y-Kk.A.y)*(Ki.B.y-Ki.A.y));
                   A2 = (Kk.A.x-Kk.B.x)*(r*(Kj.B.x-Kj.A.x)-Kj.A.y+Kj.B.y) + (Kk.B.y-Kk.A.y)*(Kj.B.x-Kj.A.x+r*(Kj.A.y-Kj.B.y));
                   A3 = (Kl.A.x-Kl.B.x)*(r*(Ki.A.x-Ki.B.x)-Ki.A.y+Ki.B.y) + (Kl.B.y-Kl.A.y)*(Ki.B.x-Ki.A.x+r*(Ki.B.y-Ki.A.y));
                   A4 = r*((Kl.A.x-Kl.B.x)*(Kj.B.x-Kj.A.x) + (Kl.B.y-Kl.A.y)*(Kj.A.y-Kj.B.y));
                   b1 = (Kk.A.y-Kk.B.y)*(r*(Ki.A.y-Kj.A.y)+Kj.A.x-Kk.A.x) + (Kk.B.x-Kk.A.x)*(r*(-Ki.A.x+Kj.A.x)+Kj.A.y-Kk.A.y);
                   b2 = (Kl.B.x-Kl.A.x)*(r*(-Ki.A.x+Kj.A.x)+Ki.A.y-Kl.A.y) + (Kl.A.y-Kl.B.y)*(r*(Ki.A.y-Kj.A.y)+Ki.A.x-Kl.A.x);
                   det = A1*A4-A2*A3;
                   if (det==0)
                     det = 1;
                   alpha = (b1*A4-A2*b2)/det;
                   beta  = (A1*b2-b1*A3)/det;
                   if (-eps<alpha && alpha < 1+eps &&
                       -eps<beta  && beta  < 1+eps) {
                     var X = new Punkt(Ki.A.x+alpha*(Ki.B.x-Ki.A.x),Ki.A.y+alpha*(Ki.B.y-Ki.A.y));
                     var Y = new Punkt(Kj.A.x+beta *(Kj.B.x-Kj.A.x),Kj.A.y+beta *(Kj.B.y-Kj.A.y));
                     var W = dreheANeunzigGradUmBUndSkaliere(Y,X,r);
                     var Z = dreheANeunzigGradUmBUndSkaliere(X,W,1/r);
                     gamma = (Z.x-Kk.A.x)/(Kk.B.x-Kk.A.x);
                     delta = (W.x-Kl.A.x)/(Kl.B.x-Kl.A.x);
                     if (-eps<gamma && gamma < 1+eps &&
                         -eps<delta && delta < 1+eps) {
                       //Haben Quadrat gefunden! (bis auf eps, aber wir nehmen lieber zu viel Quadrate als zu wenig)
                       Q = new Quadrat(X,Y,Z,W,Ki,Kj,Kk,Kl);
                       quadrate.push(Q);
                     }
                   }                                   
                 }
               }
             }
           }
         }   
       }
     }
    }
  });
  //Koennen Kanten als nicht-bewegt markieren, da alle Updates gemacht wurden:
  for (var i=0; i<m; i++) 
    kanten[i].bewegt = false;
}


//$('body').on('contextmenu', 'canvas', function(e){ return false; });
// do cool things with the context

//function $(i){ return document.getElementById(i); }

function determineMousePosition(event) {
  var rect = canvasDOM.getBoundingClientRect();
  var root = document.documentElement;
  
  mausX = event.clientX - rect.left,
  mausY = event.clientY - rect.top;
  return;
  
  if(event.offsetX || event.offsetX==0) {
//  if(event.offsetX) {
    mausX = event.offsetX;
    mausY = event.offsetY;
  } else if (event.layerX || event.layerX==0) {
//  } else if (event.layerX) {
    mausX = event.layerX - rect.left - root.scrollLeft;
    mausY = event.layerY - rect.top - root.scrollTop;
  } else {
    mausX = event.pageX;
    mausY = event.pageY;  
  }
}

//Umrechnen von Koordinaten in Pixel oder umgekehrt
function koordinatenInPixelX(x) {
  return canvasDOM.width*(x-minX)/(maxX-minX);
}

function koordinatenInPixelY(y) {
  return canvasDOM.height-canvasDOM.height*(y-minY)/(maxY-minY);
//  return canvasDOM.height*(y-minY)/(maxY-minY);
}

function pixelInKoordinatenX(x) {
  return (maxX-minX)*x/canvasDOM.width+minX;
}
    
function pixelInKoordinatenY(y) {
  return (maxY-minY)*(canvasDOM.height-y)/canvasDOM.height+minY;
//  return (maxY-minY)*y/canvasDOM.height+minY;
}

//Hinzufügen eines neuen Punktes zur Punktemenge
function neuerPunkt(x, y) {
  var K = ermittleKanteInDerNaeheDerMaus();
  //debugMessage("Neuer Punkt"+x+" "+y+" "+K);
  if (K==null) return -1;
  K.indexA.bewegt = true; //damit die alte Kante geloescht wird 
  var P = new Punkt(x,y);
  var index = punkte.indexOf(K.indexB);
  //debugMessage(index);
  punkte.splice(index,0,P); //fuege P an Stelle index hinzu
  berechneKurve(false);
  berechneQuadrate(false);
  return index;
}

    
//////////////////// Canvas /////////////////////

function debugMessage(msg) {
  $("#debugInfo").html(msg);
}

// When the browser is ready...
$(function() {

  root = document.documentElement;

  //The following is the canvas that is seen in the browser:
  canvasDOM = document.getElementById('myCanvas');
  contextDOM = canvasDOM.getContext('2d');
  contextDOM.imageSmoothingEnabled = true;
  //contextDOM.translate(0.5,0.5);

  //The following is the buffer canvas that we draw to.
  //Once drawing is finished, simply call canvasDOMUpdate() to show what was drawn.
  //This is my way to do dubble buffering. Is there a better way?
  canvas = document.createElement('canvas');
  canvas.width = canvasDOM.width;
  canvas.height = canvasDOM.height;
  context = canvas.getContext('2d');

  if (!doubleBuffering) {
    canvas = canvasDOM;
    context = contextDOM;
  }

  canvasDOM.oncontextmenu = function (e) {
    e.preventDefault();
  };

  
  context.lineWidth = 2;
  //context.fillText('Hello World!', 150, 100);
  canvasDOMUpdate();

  
  
  canvasDOM.onmousedown = function(event) {
    event.preventDefault();
    mousePressed(event);
  }

  root.onmousemove = function (event) {
    //event.preventDefault();
    determineMousePosition(event);
    mouseMoved(event);
  }

  root.onmouseup = function(event) {
    event.preventDefault();
    mouseReleased(event);
  }

  $("#sliderAspectRatio").slider({
    //range: "min",
    value: 1000,
    min: 1,
    max: 1000,
    slide: function(event, ui) {
      if (seitenVerhaeltnis != ui.value/1000) {
        seitenVerhaeltnis = ui.value/1000;
        berechneQuadrate(true);
        paint();
      }      
    }
  });
    
  // Set the initial slider amount in the #amount div element
  var value = $("#sliderAspectRatio").slider("value");
  $("#debugInfo").html(value);
  
  
  $("#checkboxCatchPoints").button({
    checked: true,
    label: "Catch points!",
    text: true,
    position: { my: "top", at: "top" }    
  });
  $("#checkboxCatchPoints").change(function () {
    if ($("#checkboxCatchPoints").is(':checked')) {
      fangePunkte();
      paint();
    }
    //debugMessage($("#checkboxCatchPoints").is(':checked'));
  });

  
  $("#selectSmoothCurve").selectmenu({
    change: function(event, data) {
      berechneKurve(true);
      berechneQuadrate(false);
      paint();
    },
    width: 180,
  });

  $("#selectColors").selectmenu({
    change: function(event, data) {
      paint();
    },
    width: 180,
  });

  $("#buttonRestart").button({label: "Restart", text: true});
  $("#buttonRestart").click(function () {
    ladeStandardPunktKonfiguration();
    paint();
  });

  $("#buttonOpen").button({label: "Open", text: true});
  $("#buttonSave").button({label: "Save", text: true});

 
  $("#buttonInfo").button({label: "Info", text: true});
  $("#buttonInfo").click(function (event) {
    event.preventDefault();
    $("#debugInfo").html(-10);
    $("#dialogInfo").dialog("open");
  });

  $("#dialogInfo").dialog({
    autoOpen: false,
    closeOnEscape: true,
    position: { my: "center", at: "center", of: window },
    width: 400,
    buttons: [{
      text: "OK",
      click: function() {
        $(this).dialog("close");
      }
    }]
  });
  
  //$("#buttonsetTop").buttonset();
  //$("#buttonsetBottom").buttonset();

  
  
  debugMessage(canvasDOM.width+" "+canvasDOM.height);


  init();


});
  
