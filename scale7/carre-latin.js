//  Génération de carrés latins par répétition de permutation
//  Auteur : Anne Cheylus CNRS 
//  Licence : GPL-3.0-or-later (https://www.data.gouv.fr/pages/legal/licences/)

//  Small Latin Squares generation by repeated permutation
//  Copyright (C) 2025  Anne Cheylus CNRS
//  This program is free software: you can redistribute it and/or modify
//  it under the terms of the GNU General Public License as published by
//  the Free Software Foundation, either version 3 of the License, or
//  (at your option) any later version.
//
//  This program is distributed in the hope that it will be useful,
//  but WITHOUT ANY WARRANTY; without even the implied warranty of
//  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
//  GNU General Public License for more details.
//
//  You should have received a copy of the GNU General Public License
//  along with this program.  If not, see <https://www.gnu.org/licenses/>.

// Verification de la validite du carre latin -- Is it a valid latin square
var estcarrelatin = function (a) {
    return (a.every(l => (Array.from(l)).sort((x,y)=>(x-y)).every((x,i) => x === i )) && 
            a[0].every((x,i) => (Array.from(a.map(l => l[i]))).sort((x,y)=>(x-y)).every((y,j) => y === j))) ;	
};
// Permutation de 0 .. n-1 -- Permutation of 0 .. n-1
var permutation = function(n) {
    var a = new Array(n).fill(0);
    a = a.map((e,i) => i);
    var b = [];
    while (a.length>0) {
        let randomindex = Math.floor(Math.random() * a.length);
        b.push(a[randomindex]);
        a.splice(randomindex,1);
    }
    return (b);
};
// Generation de carrés latins candidats par répétition de permutation
// -- Repeatedly apply permutation to generate a candidate latin square
var repetePerm = function(n=10, simple=false) {
    // vp : vecteur permuté : simple décalage de 1 ou permutation aléatoire -- permutation vector
    var vp = simple ? (new Array(n).fill(0).map((e,i)=> (i+1) % n)) : permutation(n);
    // on ne veut pas de permutation qui laisse un élément inchangé -- no unchanged element allowed
    while (vp.some((x,i) => (x === i)) && (n>1)) {
        vp = permutation(n);
    }
    // mp : matrice de permutation associée a vp -- associated permutation matrix
    var mp = new Array(n).fill(0);
    mp.forEach((e,i) => mp[i] = new Array(n).fill(0));
    vp.forEach((vpi,i) => mp[i][vpi]=1);
    // lp : matrice dont la premiere ligne est 0:(n-1) et les lignes 
    //      suivantes sont les permutations des lignes precedantes
    // lp : matrix with 0..n-1 on the first line and permutations of the previous line after
 	var lp = new Array(n).fill(0);
    lp[0] = new Array(n).fill(0).map((x,i) => i);
    for(let j=1; j<n; j++) {
        // calcul matriciel -- matrix computation : lp[i] = mp * lp[i-1]
        lp[j] = mp.map(l => l.map((x,i) => x * lp[j-1][i]).reduce((a,b) => (a+b),0));
    }
    return(lp);
};
// Génération de carrés latins par répétition de permutation jusqu'à obtenir un candidat recevable
// -- Repeatedly apply permutation to generate a matrix until we get a valid latin square
var genereCarreLatin= function(n,ordered=true, nmax=1e4) {
    var lp = repetePerm(n);
    var i=1;
    while (!estcarrelatin(lp) && (i<=nmax)) {
        // Si on arrive à nmax, on se rabat sur un simple décalage de 1
        // -- if nmax is reached, fallback to simple 1 shift
        lp = repetePerm(n, i==nmax);
        i=i+1;
    }
    if (i>nmax) console.log('fallback to simple 1-shift latin square');
    if(!estcarrelatin(lp)) throw new Error('not a latin square');
    if (! ordered) {
        var vp = permutation(n);
        // permutation des colonnes -- permute columns
        lp = lp.map( l => vp.map(j => l[j]));
        vp = permutation(n);
        // permutation des lignes -- permute lines
        lp = vp.map(j => lp[j]);
    }
    if (ordered === 'both') {
        lp = lp.sort((a,b) => a[0]  - b[0]);
    }
    console.log('latin square found in ' + i + ' iterations')
    return(lp);
}; 
