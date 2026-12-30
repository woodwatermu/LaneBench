// Atlas order belongs to the artwork. Reordering the shop or the command
// tabs must not change which model appears on a button.
const equipment='ember judge mist fox wave bore pine dusk prism comet anchor owl eclipse vest plate smoke flash frag'.split(' ')
const units=('hq reactor refinery barracks factory dock hangar radar lab coil flak battery '+
 'reserve beacon silo gate shore post rifle rocket medic ranger miner scout '+
 'tank cannon aa titan cutter frigate sub barge cruiser heli jet bomber').split(' ')

function tile(name,n,cols,rows){
 if(n<0||n>=cols*rows)return ''
 const x=(n%cols)*100/(cols-1),y=Math.floor(n/cols)*100/(rows-1)
 return '<span aria-hidden="true" class="fieldBadge '+name+'" style="background-position:'+x+'% '+y+'%"></span>'
}
export const portrait=slot=>tile('runnerFace',slot,5,2)
export const loadout=key=>tile('kitIcon',equipment.indexOf(key),3,6)
export const unitBadge=key=>tile('unitIcon',units.indexOf(key),6,6)
