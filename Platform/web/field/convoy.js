// The convoy is a moving navigation target. A one-ulp difference in sin()
// changes collisions much later in the match. Evaluate just this one period
// with the same operations on the server and in the browser. The model
// follows the reference Node 22 path, including its double rounding.
//
// Polynomial coefficients and reduction based on Sun fdlibm (netlib.org/fdlibm).
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
// Developed at SunSoft, a Sun Microsystems, Inc. business.
// Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice
// is preserved.

export function convoyZ(progress){
 const angle=2*Math.PI*progress
 const quarter=Math.round(progress*4)
 // Split pi/2, retaining the low bits during rotation to [-pi/4,pi/4].
 const high=angle-quarter*1.5707963267341256
 const low=quarter*6.077100506506192e-11
 const x=high-low,tail=(high-x)-low,x2=x*x
 let wave
 if(quarter%2){
   const c=0.0416666666666666+x2*(-0.001388888888887411+x2*(0.00002480158728947673+
    x2*(-2.7557314351390663e-7+x2*(2.087572321298175e-9-x2*1.1359647557788195e-11))))
   const offset=Math.abs(x)<.3?0:.25
   wave=1-offset-((.5*x2-offset)-(x2*(x2*c)-x*tail))
 }else{
   const s=0.00833333333332249+x2*(-.0001984126982985795+x2*(.0000027557313707070068+
    x2*(-2.5050760253406863e-8+x2*1.58969099521155e-10)))
   const x3=x*x2,cubic=-.16666666666666632
   wave=quarter?x-((x2*(.5*tail-x3*s)-tail)-x3*cubic):x+x3*(cubic+x2*s)
 }
 return 48.4+(quarter===2||quarter===3?-wave:wave)*1.27
}
