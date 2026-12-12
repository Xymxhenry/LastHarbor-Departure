// Restrict these edits to the audited R3 factory. Standard booths in CH1/CH3
// keep their closed ends, desk, side door, air conditioner and solid collider.
// CH2 uses the same posts, painted/weathered walls, glazing, skirting and eaves,
// with both ends left open for the runtime's two physical isolation shutters.
export const CH2_BOOTH_ADAPTER = {
  scope: 'R3', name: 'ch2GuardBooth',
  replacements: [
    ['o=2.6,r=2.2,a=o/2', 'o=e.shelter?.length??2.6,r=e.shelter?.width??2.2,a=o/2'],
    ['let g=.12,x=1,y=2.08,b=2.42;t.box(u,o,.12,r,0,.06,0,',
      'let g=e.shelter?.floor??.12,x=1,y=2.08,b=e.shelter?.top??2.42;t.box(u,o,g,r,0,g/2,0,'],
    ['let q=O>0?[[-a+.09,m-.04]]', 'let q=O>0&&!e.shelter?[[-a+.09,m-.04]]'],
    ['_(l-.03,1),_(-l+.03,-1);for(let H of[-1,1])',
      '_(l-.03,1),_(-l+.03,-1);let w=(m+A)/2,M=l-.03;if(!e.shelter){for(let H of[-1,1])'],
    ['let E=A-m-.02,w=(m+A)/2;', 'let E=A-m-.02;'],
    ['l+.15,{r:.006}),t.box(c,o+.36', 'l+.15,{r:.006})}t.box(c,o+.36'],
    ['t.tube(h,[[-a-.16,b-.03,l+.23]',
      'if(e.shelter){t.add(t.M("floor_epoxy"),je(Nc(o-.1,r-.1),0,g+.002,0,[-hn/2,0,0]));let z=t.group();z.userData.shelter=true;return qi(z,"guard_booth",[o,b+.127,r],[])}t.tube(h,[[-a-.16,b-.03,l+.23]'],
  ],
}
