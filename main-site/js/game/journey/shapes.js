// The solid shapes of The Journey from the desert's end to the pyramid. The scenery
// draws them and the line stands on them, so there is no drawing here.

import { around } from "../ground.js";
import { DIRS, mulberry32 } from "../level.js";

export const FIRST = 11.6325;
const R = Math.SQRT1_2;
// The way runs this far left of the recording it was traced from: [ahead, across]
const SLIDE = [[575, 5.76], [590, 5.12], [600, 5.12], [615, 4], [655, 4], [665, 3.4], [675, 3.34], [685, 2.46]];
const slide = (a) => {
  const i = SLIDE.findIndex(([at]) => at > a);
  if (i < 1) return SLIDE.at(i)[1];
  const [p, u] = SLIDE[i - 1], [q, v] = SLIDE[i];
  return u + ((v - u) * (a - p)) / (q - p);
};
// Places are [ahead, across, height]: along the road, left of it, and up
export const P = (a, c, y) => [(a + c + slide(a)) * R, y, (a - c - slide(a)) * R];
export const triples = (list, from = 0) => Array.from({ length: (list.length - from) / 3 }, (_, i) => list.slice(from + i * 3, from + i * 3 + 3));
const pairs = (list, from = 0) => Array.from({ length: (list.length - from) / 2 }, (_, i) => list.slice(from + i * 2, from + i * 2 + 2));
const mean = (list) => list.reduce((t, v) => t + v, 0) / list.length;

// The beats each group is drawn and solid in
export const SPAN = {
  floor: [167.5, 199], raised: [176, 199], beams: [179, 205], cliff: [181, 205], great: [189, 218],
  passed: [181.3, 195.3], bridge: [206.5, 228],
  near: [204, 248], far: [244, 300], lawn: [233.2, 300],
};

// Slab tops as [y, ahead, across, ...], traced off the recording
const SLABS = [
  [-0.05,586.1,-17.6,592.6,-11.1,596.0,-14.6,595.0,-15.4,594.2,-16.6,588.9,-19.9,585.3,-18.1,584.6,-16.5],
  [-0.05,592.6,-11.1,596.8,-8.3,600.1,-7.0,603.1,-9.5,607.1,-13.6,606.6,-13.9,600.1,-11.0,597.1,-14.4,596.0,-14.6],
  [-0.05,600.2,0.8,604.1,-1.6,609.6,-8.4,609.0,-10.5,606.6,-13.6,603.1,-9.5,600.0,-6.9,597.6,-4.5],
  [-0.05,589.5,-14.9,594.2,-16.6,594.0,-18.0,593.0,-19.4,588.2,-20.0,586.1,-17.6],
  [-0.05,600.1,-11.8,601.8,-13.7,603.4,-17.3,605.7,-17.9,606.4,-19.6,608.2,-21.8,597.3,-22.0,597.3,-19.3,596.7,-16.3,597.6,-15.1],
  [-0.1,588.7,-20.8,592.9,-19.3,594.4,-19.3,593.1,-22.0,589.1,-22.1],
  [-0.05,606.6,-13.6,610.6,-13.7,614.9,-17.5,613.9,-18.6,612.1,-19.0,609.8,-16.6,606.9,-17.2,604.0,-13.6,603.1,-10.0],
  [-0.05,608.9,-10.8,615.9,-14.3,613.3,-16.7,610.4,-13.9,607.1,-13.6],
  [-0.05,610.1,-8.3,620.2,-11.6,617.8,-14.4,615.9,-12.5,609.4,-9.8],
  [-0.05,611.0,1.2,618.6,3.5,627.6,-8.8,622.8,-11.7,621.4,-10.0,613.1,-7.6,610.2,-7.9],
  [0.36,606.6,5.2,623.8,17.7,621.3,8.0,612.1,3.6],
  [0.48,629.6,30.9,656.7,32.2,648.0,18.4,621.0,7.5,623.6,17.4],
  [-0.1,605.7,-18.0,608.6,-17.4,609.0,-18.6,610.4,-19.0,609.5,-19.3,606.5,-19.6],
  [-0.6,616.5,-16.2,618.3,-17.2,614.6,-21.1,613.1,-20.4,612.6,-18.9],
  [-0.05,570.5,-8.6,572.7,-7.7,575.9,-10.0,579.1,-12.0,581.9,-9.3,583.1,-10.4,586.3,-13.4,583.3,-14.2,579.5,-17.7],
  [-0.05,572.4,-6.5,574.5,-4.4,581.6,-3.6,582.8,-5.2,572.7,-6.6],
  [-0.05,575.0,-5.1,581.6,-3.6,591.5,-8.9,589.2,-10.2,586.2,-7.4,583.4,-7.0,581.7,-7.7],
  [-0.05,580.7,-7.6,583.3,-7.4,587.3,-9.8,585.0,-10.7],
  [-0.05,586.2,-13.4,588.1,-11.8,589.0,-9.7,594.2,-8.4,592.8,-11.0,592.1,-11.7,586.1,-17.6,582.6,-14.3],
  [0.36,569.3,4.5,568.3,7.8,572.7,11.9,576.8,3.6,573.6,1.2],
  [-0.05,570.8,-0.6,576.3,0.2,581.0,-1.2,572.0,-6.1],
  [-0.05,581.9,-2.9,584.2,-0.9,589.8,-6.4,590.9,-7.3,581.7,-3.5],
  [-0.05,583.1,12.2,586.3,13.0,589.2,4.7,594.4,2.2,595.9,-0.3,592.2,-2.9,589.9,-6.6,584.3,-1.1],
  [0.36,583.1,17.9,587.1,19.6,599.3,7.8,597.9,6.8,587.0,9.7],
  [-0.05,592.0,-2.4,594.1,-1.1,596.4,-1.0,596.4,-5.1,597.2,-6.7,595.5,-7.0,592.7,-5.5],
  [-0.05,588.0,10.5,591.1,13.6,592.6,12.4,600.2,7.5,594.5,-6.2,585.9,-4.8,590.1,-0.5],
  [-0.05,581.5,4.4,586.8,9.0,588.8,-1.0,580.0,0.7],
  [-0.05,579.0,-1.4,585.8,-3.9,585.0,-5.4,581.7,-5.4,578.0,-7.6,578.0,-5.6],
  [-0.05,578.4,-7.9,584.8,-5.7,586.2,-8.2,582.3,-11.8,579.1,-10.2],
  [-0.05,575.1,-4.1,578.6,-1.7,577.9,-5.7,577.2,-9.9,576.0,-8.0,575.4,-6.1],
  [-0.05,575.1,-7.9,581.0,-13.1,581.5,-16.1,580.5,-16.4,576.6,-12.8,575.4,-13.4,573.8,-11.6,572.2,-10.9],
  [-0.3,569.4,-8.1,572.2,-10.7,570.9,-12.5,569.1,-8.8],
  [-0.05,596.7,-17.0,600.2,-24.8,595.2,-31.5,592.4,-31.3,589.5,-28.9,590.3,-24.3,593.6,-19.8],
  [-0.1,590.3,-24.2,589.1,-27.3,585.1,-33.1,582.8,-33.0,580.0,-31.1,579.1,-29.2,586.0,-29.1],
  [-0.3,580.5,-23.5,590.3,-24.4,586.3,-29.5,579.3,-29.5,578.2,-22.4],
  [-0.05,617.1,-9.2,611.7,-16.7,604.9,-17.7,605.9,-11.4],
  [-0.05,599.3,-10.6,604.8,-16.0,599.1,-20.6,595.1,-13.8],
  [-0.05,599.4,-2.0,612.2,-4.0,606.0,-11.6,597.1,-9.2],
  [-0.05,593.2,-1.6,599.8,-1.5,606.5,-14.9,605.0,-16.6,599.0,-11.0,595.1,-9.3],
  [-0.05,581.8,15.6,585.9,15.5,586.7,4.1,585.2,8.0,582.3,7.9],
  [-0.05,593.2,10.2,600.2,3.3,614.5,11.6,619.6,5.1,615.5,1.8,598.8,-1.5],
  [-0.1,591.3,-8.1,595.2,-9.0,599.1,-10.8,595.7,-13.8,592.6,-12.2],
  [-0.05,625.4,12.4,630.5,-2.4,624.4,-7.3,617.4,2.8],
  [0.36,622.1,21.3,631.7,29.1,652.4,26.6,632.1,4.1,625.2,11.9],
  [-0.05,583.2,-5.7,585.8,-5.9,587.9,-8.3,583.8,-9.5,583.4,-9.1],
];
// The glow and the walls beside it as [colour of each corner, ahead, across, y, ...]
const GLOW = [
  ["RRRRRR",576.1,4.3,-0.015,578.0,5.9,-0.015,584.0,-0.6,-0.015,581.8,-2.8,-0.015,580.2,-1.2,-0.015,580.7,-0.7,-0.015],
  ["RRRR",571.6,-5.8,-0.0149,580.6,-0.7,-0.0149,582.3,-2.6,-0.0149,572.3,-6.5,-0.0149],
  ["RRRR",581.3,-3.1,-0.0148,590.8,-7.0,-0.0148,591.5,-8.4,-0.0148,582.5,-5.0,-0.0148],
  ["RRRR",579.1,-11.9,-0.0147,582.0,-9.2,-0.0147,583.0,-10.3,-0.0147,580.0,-12.4,-0.0147],
  ["RRRR",581.7,-9.1,-0.0146,582.8,-9.8,-0.0146,586.7,-13.8,-0.0146,586.1,-13.8,-0.0146],
  ["RRRR",592.5,-6.6,-0.0145,597.0,-9.4,-0.0145,596.7,-10.0,-0.0145,592.8,-7.6,-0.0145],
  ["RRRR",592.7,-5.2,-0.0144,596.0,-7.1,-0.0144,596.0,-8.5,-0.0144,593.1,-6.6,-0.0144],
  ["WRWW",570.5,4.2,-0.0368,576.7,4.3,-0.0368,580.8,-0.9,-0.0368,576.1,0.4,-0.0368],
  ["CRRWWWCW",585.3,10.9,-0.0367,587.3,11.6,-0.0367,599.2,7.2,-0.0367,600.1,4.7,-0.0367,600.1,-1.1,-0.0367,596.0,-1.5,-0.0367,594.4,2.8,-0.0367,588.9,5.3,-0.0367],
  ["WWCWW",600.0,-7.5,-0.0441,601.0,-7.0,-0.0441,607.2,-13.7,-0.0441,606.4,-14.4,-0.0441,601.0,-9.6,-0.0441],
  ["RWWC",600.0,-2.3,-0.0365,606.8,-9.9,-0.0365,606.1,-10.9,-0.0365,599.9,-4.6,-0.0365],
  ["RRCR",606.5,-13.8,-0.0214,609.0,-10.3,-0.0214,608.7,-11.4,-0.0214,606.9,-13.9,-0.0214],
  ["WRC",615.8,13.3,-0.0338,625.0,19.4,-0.0338,618.3,4.4,-0.0338],
  ["WRW",578.0,-17.3,-1.0,582.5,-14.3,-0.0337,582.2,-16.4,-4.0],
  ["KCKW",579.4,-17.6,-0.0436,585.8,-17.1,-0.0436,588.1,-19.9,-0.0436,583.3,-21.6,-0.0436],
  ["CRWW",586.1,-17.6,-0.036,593.9,-13.0,-0.036,594.0,-14.7,-0.036,588.1,-19.9,-0.036],
  ["CKPP",588.5,-20.5,-0.0434,593.9,-16.5,-0.0434,594.3,-19.2,-0.0434,588.8,-20.4,-0.0434],
  ["WPKK",584.0,-22.2,-0.0433,588.8,-20.4,-0.0433,594.3,-19.2,-0.0433,593.2,-22.0,-0.0433],
  ["KKPP",595.5,-16.3,-0.0432,597.2,-16.2,-0.0432,597.2,-19.3,-0.0432,594.3,-19.2,-0.0432],
  ["WRWW",592.6,-11.2,-0.0356,596.0,-14.6,-0.0356,596.5,-16.3,-0.0356,593.1,-12.7,-0.0356],
  ["WCWW",600.1,-11.2,-0.043,601.9,-12.2,-0.043,601.9,-13.9,-0.043,600.2,-13.0,-0.043],
  ["NNNW",618.4,4.0,-0.0429,628.1,-8.6,-0.0429,623.4,-11.4,-0.0429,615.6,-2.0,-0.0429],
  ["CRRW",580.2,0.9,-0.0278,588.9,-1.3,-0.0278,587.5,-3.5,-0.0278,578.8,-1.3,-0.0278],
  ["WRRW",577.9,-7.6,-0.0277,585.2,-4.1,-0.0277,586.2,-4.5,-0.0277,577.2,-9.9,-0.0277],
  ["RRRR",585.9,-4.2,-0.0126,595.0,-5.8,-0.0126,591.5,-8.5,-0.0126,585.7,-6.8,-0.0126],
  ["RRRR",593.4,3.6,-0.0125,593.2,2.2,-0.0125,586.1,-4.6,-0.0125,585.8,-3.9,-0.0125],
  ["RCKR",583.6,-13.9,-0.0274,586.9,-16.8,-0.0274,585.1,-18.7,-0.0274,583.0,-16.6,-0.0274],
  ["KPK",582.7,-15.6,-0.0423,585.4,-18.8,-0.0423,579.9,-20.0,-0.0423],
  ["PPPKK",586.1,-18.5,-0.0422,591.5,-20.0,-0.0422,592.4,-22.0,-0.0422,586.3,-22.3,-0.0422,585.9,-19.2,-0.0422],
  ["RRC",592.8,-10.8,-0.0221,595.1,-13.9,-0.0221,589.5,-13.8,-0.0221],
  ["CWWC",592.4,-14.5,-0.042,593.5,-18.7,-0.042,588.4,-19.1,-0.042,588.0,-16.8,-0.042],
  ["WCWW",584.9,-19.5,-0.0419,583.5,-22.4,-0.0419,578.5,-22.3,-0.0419,578.6,-21.2,-0.0419],
  ["PKPP",578.3,-22.4,-0.0418,590.2,-24.1,-0.0418,589.7,-24.5,-0.0418,578.1,-22.7,-0.0418],
  ["RRRR",594.9,-5.7,-0.0117,597.1,-8.7,-0.0117,595.1,-10.0,-0.0117,591.4,-8.3,-0.0117],
  ["RRRR",583.0,-1.5,-0.0116,590.4,-4.9,-0.0116,590.6,-8.8,-0.0116,583.2,-5.3,-0.0116],
  ["RRCR",582.3,7.8,-0.019,585.1,8.3,-0.019,586.6,0.8,-0.019,582.9,-1.3,-0.019],
  ["RRRR",591.8,-6.7,-0.0114,594.9,-8.8,-0.0114,594.8,-9.6,-0.0114,591.8,-7.2,-0.0114],
  ["RRRR",592.7,-5.1,-0.0113,594.9,-7.0,-0.0113,594.6,-8.8,-0.0113,592.4,-6.5,-0.0113],
  ["RRC",592.0,-11.1,-0.0212,595.0,-14.1,-0.0212,593.2,-14.1,-0.0212],
  ["KCWK",596.5,-19.2,-0.0411,599.6,-18.6,-0.0411,600.9,-23.0,-0.0411,597.9,-23.3,-0.0411],
  ["CKKC",592.1,-13.4,-0.041,593.2,-17.6,-0.041,590.8,-19.5,-0.041,588.7,-17.2,-0.041],
  ["WCW",598.7,-10.5,-0.0409,599.3,-18.6,-0.0409,596.1,-19.4,-0.0409],
  ["WCWW",597.3,-2.6,-0.0408,602.7,-6.9,-0.0408,604.5,-12.7,-0.0408,598.3,-6.9,-0.0408],
];
// Lumps of rock as [ahead, across, height] round each top
const LUMPS = [
  [605.9,14.3,1.0,611.1,25.1,1.0,633.0,26.2,1.0,626.1,2.0,1.0,605.9,5.5,1.0],
  [605.5,4.7,0.0,626.6,1.0,0.0,621.2,-8.4,0.0,617.7,-10.9,0.0,609.0,-2.6,0.0,606.0,3.8,0.0],
  [668.1,-2.1,1.5,674.5,-8.5,1.5,670.3,-13.8,0.8,668.1,-13.8,0.8,664.3,-8.7,1.5,662.2,-8.7,1.5],
  [678.6,2.1,4.0,686.5,2.2,4.0,682.6,-3.6,4.0,676.7,-2.9,4.0,676.6,0.1,4.0],
  [677.0,-11.7,2.0,677.8,-12.7,3.2,683.9,-18.8,3.2,672.1,-24.1,3.2,667.9,-21.2,3.2,669.8,-17.9,3.2,674.8,-13.8,3.2],
  [664.8,-15.7,1.0,666.8,-17.5,1.0,662.8,-20.9,0.3,664.2,-15.5,0.3],
  [676.6,-14.3,6.0,676.6,-32.3,6.0,667.8,-23.0,2.0,669.6,-21.3,2.0,677.8,-14.4,2.0],
  [672.8,-27.4,0.0,670.5,-32.9,1.5,670.2,-34.3,0.0,670.0,-25.5,0.0],
  [674.5,-3.1,1.0,679.1,-4.3,1.0,679.0,-7.4,1.0,675.9,-6.8,1.0,673.3,-6.2,1.0,673.2,-4.3,1.0],
  [679.5,-5.4,1.2,681.9,-5.3,1.2,686.3,-13.4,1.2,683.9,-13.2,1.2,678.7,-7.5,1.2],
  [686.5,3.5,2.5,692.3,2.9,2.5,692.3,-1.1,2.5,687.7,-0.5,2.5,686.3,1.5,2.5],
  [691.2,0.6,3.0,699.7,3.4,3.0,699.7,0.1,3.0,693.3,-2.9,3.0,686.6,-4.2,3.0,691.0,-1.7,3.0],
  [697.5,-0.9,3.6,702.0,-4.2,3.6,698.5,-6.2,3.6,690.9,-7.4,3.6,690.9,-3.9,3.6],
  [692.5,-3.8,2.0,693.8,-5.0,2.0,695.7,-10.4,2.0,692.7,-10.6,2.0,687.7,-7.6,2.0],
  [684.9,-7.8,0.4,686.9,-9.5,0.4,687.5,-10.8,0.4,685.3,-13.5,0.4,682.9,-8.6,0.4],
];
// The high side of the great rock: its top edge, then where it meets the floor
const WALL = [[697.1,-10.1,3.4,701.8,-14.2,3.6,688.4,-24.8,3.2,692.0,-27.2,4,695.3,-34.0,4.2,687.5,-40.4,4,681.4,-34.7,3.4,687.5,-24.4,3.2],[685.4,-13.0,-0.1,683.3,-15.9,-0.1,680.9,-17.2,-0.1,675.5,-21.3,-0.1,673.3,-23.0,-0.1,671.3,-24.5,-0.1,671.4,-28.0,-0.1,674.4,-31.1,-0.1]];
// The right-hand cliff as [ahead, across, height] round each top
const CLIFF = [
  [661.1,-15.3,8.4,662.2,-15.7,9.3,681.6,-40.1,8.4,681.0,-43.0,4.6,677.2,-36.7,6.3,666.7,-24.8,5.5,665.0,-22.0,6.3],
  [654.5,-15.9,7.0,661.8,-25.0,6.7,661.0,-26.8,3.8,651.8,-18.9,0.3],
  [662.0,-33.4,9.7,665.2,-39.8,7.0,660.4,-43.7,-3.4,654.5,-34.3,-1.0],
  [644.7,-15.4,4.6,646.5,-17.4,4.9,651.2,-29.3,-1.8,649.1,-28.1,-3.3],
  [646.0,-16.1,1.6,647.3,-18.5,0.7,648.4,-29.1,-9.2,646.0,-27.0,-10.1],
  [670.0,-13.8,9.7,674.7,-18.9,10.4,677.0,-23.6,8.4,669.2,-14.4,8.0],
  [679.6,-20.1,11.1,681.8,-29.0,11.5,671.7,-27.2,-0.2,670.7,-24.7,-0.7],
];
// The dark wall left of the pillars, faces like GLOW
const LEFTWALL = [
  ["NNNM",625.5,35.8,20.7,630.3,34.0,21.1,636.0,28.8,15.1,630.2,32.6,19.4],
  ["NMCC",625.5,35.8,20.7,630.2,32.6,19.4,631.5,25.2,15.1,620.5,23.9,9.4],
  ["MNNC",630.2,32.6,19.4,636.0,28.8,15.1,632.3,7.1,-1.2,631.5,25.2,15.1],
  ["CNCN",631.5,25.2,15.1,632.3,7.1,-1.2,627.9,7.8,-2.2,620.5,23.9,9.4],
  ["NCMN",620.5,23.9,9.4,627.9,7.8,-2.2,624.6,6.1,-4.4,617.8,15.9,3.2],
  ["NNNM",627.9,7.8,-2.2,632.3,7.1,-1.2,632.1,2.8,-8.0,624.6,6.1,-4.4],
  ["MMN",617.8,15.9,3.2,624.6,6.1,-4.4,613.9,6.9,-5.6],
  ["NNUU",606.9,41.2,22.2,617.1,34.8,22.6,616.0,27.0,13.7,602.5,28.2,8.9],
  ["NNMUU",617.1,34.8,22.6,627.6,28.1,23.1,632.9,19.9,15.4,619.7,23.9,10.4,616.0,27.0,13.7],
  ["UUUCC",602.5,28.2,8.9,616.0,27.0,13.7,619.7,23.9,10.4,604.5,15.2,-0.9,602.7,24.2,8.2],
  ["UMNU",619.7,23.9,10.4,632.9,19.9,15.4,630.5,5.6,-1.2,623.7,8.5,2.2],
  ["CCU",602.5,28.2,8.9,604.5,15.2,-0.9,598.3,15.4,-4.1],
  ["UUWC",619.7,23.9,10.4,623.7,8.5,2.2,612.5,13.1,0.4,604.5,15.2,-0.9],
  ["NNUUN",599.7,51.8,23.6,620.0,35.3,24.1,626.6,23.3,15.2,606.7,27.1,5.7,594.1,37.7,7.4],
  ["UUMUW",606.7,27.1,5.7,626.6,23.3,15.2,628.9,5.4,-1.8,617.2,7.9,-5.1,606.7,15.6,-2.4],
  ["NUWC",594.1,37.7,7.4,606.7,27.1,5.7,606.7,15.6,-2.4,590.7,21.6,-4.5],
];
// [ahead, across, height] of the head and of a point below, half width, paleness
const COLUMNS = [
  [635.6,-23.7,-0.5,631.7,-25.0,-6.9,2.3,0],
  [649.1,-1.7,9,644.8,-4,3.0,1.6,0],
  [659.7,-2.1,3,651.4,-6.9,-8.1,2.0,0.3],
  [652.2,8.5,-1,646.3,0.8,-10.0,3.3,0],
  [642.1,13.8,-3,638.2,6.2,-9.5,3.9,0],
  [633.8,-25.2,-0.5,625.0,-27.2,-13.7,3.1,0],
  [647.7,-30.5,-1.5,636.0,-30.7,-16.0,3.3,0.15],
  [629.9,-0.1,4,626.2,-5.9,-7.7,2.2,0.6],
  [637.3,-25.1,-1,620.4,-27.8,-25.3,4.9,0.1],
  [649.7,-30.4,-2,637.0,-30.8,-18.3,4.1,0.3],
];
// Close by the pillars, passed before the camera swings
const PASSED = [
  [634.1,0.1,4,631.8,-5.9,-5.4,2.7,0.45],
  [642.7,-1.3,4,634.1,-11.0,-17.4,3.2,0.55],
  [637.5,0.4,-4,636.5,-3.1,-9.0,2.1,0],
];
// Pale ones far ahead, gone before the camera gets there
const STACKS = [
  [673.2,18.1,0,664.7,9.7,-20.0,2.1,0.6],
  [685.3,-1.8,5,676.4,-4.7,-6.4,2.1,0.65],
  [668.8,-11.3,5,664.7,-12.3,-0.2999999999999998,2.1,0.55],
  [681.2,26.2,0,668.2,16.3,-28.1,2.1,0.7],
];
// The dark roof of the canyon and the far wall fading under it, faces like GLOW
const HAZE = [
  ["DDUD",593.1,64.7,13.9,604.5,38.9,13.9,593.4,28.5,6.5,588.0,62.5,7.4],
  ["DDUU",604.5,38.9,13.9,617.6,2.7,13.9,602.4,3.1,7.1,599.0,16.4,6.7],
  ["DUU",604.5,38.9,13.9,599.0,16.4,6.7,593.4,28.5,6.5],
  ["DDUD",617.6,2.7,13.9,622.9,-9.2,13.9,613.7,-8.7,7.5,614.0,-3.1,10.4],
  ["UDCU",602.4,3.1,7.1,617.6,2.7,13.9,605.0,-1.1,7.9,599.1,3.9,4.0],
  ["HHJSJ",588.9,66.2,7.1,597.6,35.9,5.2,593.0,18.0,-8.1,580.7,42.4,-15.8,586.0,68.1,1.8],
  ["HHJJJ",597.6,35.9,5.2,602.5,20.1,6.0,603.2,11.6,2.8,595.6,9.1,-6.5,593.0,18.0,-8.1],
  ["HJJJ",602.5,20.1,6.0,606.3,5.5,6.3,599.2,6.6,-0.8,603.2,11.6,2.8],
];
// The ground the canyon covers, and the great rock after the pillars
const CANYON = [[569.5, -8], [556, -9], [554, -16], [554, -27], [566, -28], [570, -19], [575, -24.5], [579, -30], [586, -32], [595, -31], [600, -23], [606, -17], [607, -13], [616, -10], [630, -6], [634, 3], [624, 10], [610, 12], [592, 15], [584, 20], [576, 19], [574, 4], [573, -3]];
const GREAT = [[655, -9], [663, -7], [675, -7], [688, -6], [695.5, -6], [696.5, -16], [690, -27], [676, -31], [664, -28], [655, -21]];
// Broad slabs fitted together over an outline
function slabs(rand, outline, size, draw) {
  const clip = (poly, nx, ny, d) => poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * ny - d, db = b[0] * nx + b[1] * ny - d;
    const out = da <= 0 ? [a] : [];
    if (da * db < 0) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
    return out;
  });
  const within = (x, y) => outline.reduce((hit, [ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    return (ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay) ? !hit : hit;
  }, false);
  const as = outline.map((p) => p[0]), cs = outline.map((p) => p[1]);
  const seeds = [];
  for (let a = Math.min(...as); a < Math.max(...as); a += size) {
    for (let c = Math.min(...cs); c < Math.max(...cs); c += size) seeds.push([a + rand() * size * 0.8, c + rand() * size * 0.8]);
  }
  for (const p of seeds) {
    if (!within(...p)) continue;
    const r = size * 0.95;
    let poly = [[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]];
    for (const o of seeds) {
      const dx = o[0] - p[0], dy = o[1] - p[1], d = Math.hypot(dx, dy);
      if (d > 0.01 && d < size * 3) poly = clip(poly, dx / d, dy / d, (o[0] ** 2 + o[1] ** 2 - p[0] ** 2 - p[1] ** 2) / 2 / d);
    }
    if (poly.length > 2) draw(p, poly);
  }
}

// Flat faces that keep their own colours, as [tones, corners in the world]
const faces = (list) => list.map(([tones, ...rest]) => {
  let at = triples(rest).map((p) => P(...p));
  // The pure red faces are veins, so they are drawn narrower than they were traced.
  if (/^R+$/.test(tones) && at.length === 4) {
    const long = (i, j) => Math.hypot(at[j][0] - at[i][0], at[j][2] - at[i][2]);
    const k = long(0, 1) > long(1, 2) ? [3, 2, 1, 0] : [1, 0, 3, 2];
    at = at.map((p, i) => p.map((v, n) => v + (at[k[i]][n] - v) * 0.22));
  }
  return [tones, at];
});

// A leaning column as stepped lengths: each is a ring of [ahead, across] round the head and the foot
function column(rand, [a, c, y, a2, c2, y2, half, pale]) {
  const wide = half * 0.82;
  const down = (h) => {
    const k = (y - h) / (y - y2);
    return [a + (a2 - a) * k, c + (c2 - c) * k];
  };
  const steps = [y, y - 6 - rand() * 4, y - 15 - rand() * 5, -34];
  const lengths = [0, 1, 2].map((n) => {
    const w = wide * [1, 1.2, 1.35][n], off = (rand() - 0.5) * wide * 0.5;
    const ring = (h) => {
      const [x, z] = down(h);
      return [[x - w, z - w * 0.8 + off], [x - w * 0.8, z + w + off], [x + w, z + w * 0.8 + off], [x + w * 0.8, z - w + off]];
    };
    return { high: steps[n], low: steps[n + 1] - 1, ring };
  });
  return { pale, lengths, head: y };
}

const made = new WeakMap();
const keep = (level, name, make) => {
  const all = made.get(level) ?? made.set(level, {}).get(level);
  return (all[name] ??= make());
};

export const canyonShapes = (level) => keep(level, "canyon", () => {
  const rand = mulberry32(level.def.seed + 911);
  const pick = (a, b) => a + rand() * (b - a);
  const { centre } = around(level, FIRST);
  // How far a point is to the side of the path
  const clear = (a, c) => {
    const [x, , z] = P(a, c, 0);
    return Math.min(...level.tiles.map((t) => Math.hypot(Math.max(t.x0 - x, 0, x - t.x1), Math.max(t.z0 - z, 0, z - t.z1))));
  };
  // A ring of rock moved over so no corner stands above the path
  const beside = (ring) => {
    const a0 = mean(ring.map((p) => p[0])), c0 = mean(ring.map((p) => p[1]));
    let near = 0, best = Infinity;
    for (let b = 180; b < 215; b += 0.5) {
      const p = centre(b), a = (p.x + p.z) * R;
      if (Math.abs(a - a0) < best) [near, best] = [(p.x - p.z) * R, Math.abs(a - a0)];
    }
    const side = c0 + slide(a0) > near ? 0.5 : -0.5;
    return ring.map(([a, c, y]) => {
      if (y > -0.06) for (let i = 0; i < 40 && clear(a, c) < 1.6; i++) c += side;
      return [a, c, y];
    });
  };
  const flatRing = (poly, y) => poly.map(([a, c]) => [a, c, y]);
  const floor = [], raised = [], cliff = [], great = [], beams = [], chunks = [];

  // The canyon floor
  slabs(rand, CANYON, 4.6, (p, poly) => {
    const y = Math.min(-0.3, pick(-1.7, -0.5)), sa = pick(-0.03, 0.03), sc = pick(-0.03, 0.03);
    const ring = poly.map(([a, c]) => [a, c, Math.min(-0.3, y + (a - p[0]) * sa + (c - p[1]) * sc)]);
    floor.push({ ring, bottom: -30, red: rand() < 0.2 });
  });
  for (const [y, ...rest] of SLABS) floor.push({ ring: flatRing(pairs(rest), y), bottom: -6 });
  for (const [a, c, y] of [[579, -28, -1], [588, -29, 0.4], [598, -26, 0.8]]) {
    floor.push({ ring: flatRing([[a - 4, c - 2], [a, c - 4], [a + 5, c - 1], [a + 3, c + 4], [a - 3, c + 3]], y - 0.4), bottom: -30 });
  }
  for (const [a, c, y, w, d] of [[562, -22, -1.5, 8, 9], [571, -27, 0.8, 9, 10], [581, -31, 0.5, 8, 7], [558, -17, -3, 6, 7], [590, -30, -1, 7, 8]]) {
    const [x, , z] = P(a, c, 0), ry = pick(0.4, 1.2), cos = Math.cos(ry), sin = Math.sin(ry);
    const foot = [[-w * 0.5, -d * 0.2], [-w * 0.2, -d * 0.5], [w * 0.45, -d * 0.35], [w * 0.5, d * 0.3], [-w * 0.1, d * 0.5]].map(([px, pz]) => {
      const X = x + px * cos + pz * sin, Z = z - px * sin + pz * cos;
      const ahead = (X + Z) * R;
      return [ahead, (X - Z) * R - slide(ahead), y];
    });
    const am = mean(foot.map((q) => q[0])), cm = mean(foot.map((q) => q[1]));
    floor.push({ ring: foot.map(([pa, pc]) => [am + (pa - am) * 0.8, cm + (pc - cm) * 0.8, y]), foot, bottom: y - 22 });
  }

  // Raised rock at the far end of the canyon
  for (const rest of LUMPS) {
    const ring = triples(rest);
    if (ring[0][0] <= 640) raised.push({ ring, bottom: -4 });
  }

  // The cliff on the right of the chasm
  for (const rest of CLIFF) {
    const ring = beside(triples(rest));
    cliff.push({ ring, bottom: -34, foot: ring.map(([a, c, y]) => [a - 4, c, y]) });
  }
  slabs(rand, [[646, -26], [676, -24], [682, -44], [650, -46]], 9, (p, poly) => {
    const y = pick(-6, 5);
    cliff.push({ ring: poly.map(([a, c]) => [a, c, y + (a - p[0]) * 0.15]), bottom: -34 });
  });

  // The great rock that carries the path to the rope bridge
  slabs(rand, GREAT, 7.5, (p, poly) => {
    const edge = p[1] > -6 || p[1] < -24, tilt = edge ? pick(-0.03, 0.03) : 0, y = edge ? pick(-2.5, -0.4) : -0.06;
    great.push({ ring: poly.map(([a, c]) => [a, c, Math.min(-0.06, y + (c - p[1]) * tilt)]), bottom: -34, inner: !edge });
  });
  // It reaches under both corners before the bridge and right up to the planks.
  const bridge = level.segments.find((s) => Math.abs(s.beat - FIRST - 209.5) < 0.01);
  if (bridge) {
    const ring = [[-10, -13], [7, -13], [7, -2.6], [0.9, -2.6], [0.9, 6], [-10, 6]].map(([x, z]) => {
      const X = bridge.x + x, Z = bridge.z + z;
      const a = (X + Z) * R;
      return [a, (X - Z) * R - slide(a), -0.03];
    });
    great.push({ ring, bottom: -34, inner: true });
  }
  for (const rest of LUMPS) {
    const ring = beside(triples(rest));
    // Only the ones on the great rock, which starts past the canyon
    if (ring[0][0] > 640) great.push({ ring, bottom: -5, foot: ring.map(([a, c, y]) => [a + 0.3, c + 0.3, y]), lumpy: true });
  }
  const [top, foot] = WALL.map((l) => beside(triples(l)));
  great.push({ ring: top, foot, bottom: -34, wall: true });
  // Chunks along both edges
  for (const [a, c, y, w] of [[664, -4, -3, 2.2], [672, -4.5, -1.6, 2], [690, -4, -2, 1.6], [672, -33, -2, 3], [685, -31, -1, 3]]) {
    const [x, , z] = P(a, c, 0);
    chunks.push({ x, y, z, ry: pick(0, 3), w: w * 1.4, h: w, d: w });
  }

  // The way crosses on beams, each corner on a ragged leg
  for (const g of level.segments) {
    const b = g.beat - FIRST;
    if (b < 181 || b > 200) continue;
    const long = g.beats * level.upb, x = g.dir === 1 ? g.x + long / 2 : g.x, z = g.dir === 1 ? g.z : g.z + long / 2;
    for (const [y, w, h, d] of [[-0.82, 3.3, 0.6, long - 0.8], [-1.4, 2.1, 0.55, long * 0.6]]) {
      beams.push({ x, y, z, ry: 0, w: g.dir === 1 ? d : w, h, d: g.dir === 1 ? w : d });
    }
    let y = -0.55;
    for (const [w, h] of [[3.5, 1], [2.4, 1.3], [3, 0.8], [1.9, 3], [2.3, 1.2], [1.5, 6], [1.9, 2], [1.2, 16]]) {
      y -= h;
      beams.push({ x: g.x + pick(-0.25, 0.25), y: y + h / 2, z: g.z + pick(-0.25, 0.25), ry: pick(-0.2, 0.2), w: w * pick(0.85, 1.05), h, d: w * pick(0.85, 1.05), leg: true });
    }
  }

  const columns = COLUMNS.map((c) => column(rand, c));
  // Broken blocks piled low on the near side
  for (const [a, c, y, w] of [[628, 9, -12, 4], [634, 12, -10, 3], [641, 9, -13, 3.5], [622, -26, -14, 3], [652, 6, -12, 3]]) {
    columns.push(column(rand, [a, c, y, a - 6, c - 3, y - 14, w, 0]));
  }
  return {
    floor, raised, cliff, great, beams, chunks, columns,
    passed: PASSED.map((c) => column(rand, c)), stacks: STACKS.map((c) => column(rand, c)),
    glow: faces(GLOW), leftwall: faces(LEFTWALL), haze: faces(HAZE),
  };
});

/* The sky garden */

// Traced grass islands: [beat, height, depth, [[across, ahead], ...]]
const ISLANDS = {
  near: [
    [222, -0.5, 11, [[10.9, -9], [10, -5.7], [10.2, -1.4], [5.7, -3.4], [0.5, -4.6], [0.7, -6.1], [4.1, -7.3], [6.5, -9.1], [6.2, -9.8], [5.3, -10.5], [5.7, -11.8], [6.1, -13.8], [9, -12.4]]],
    [222, -0.4, 9, [[11.2, 3.7], [3.8, 6.1], [0.9, 4.8], [5.6, 0], [8.9, -2]]],
    [222, -0.15, 9, [[1.5, 0.4], [-2.1, 4.1], [-5.9, -2.8], [-6.2, -4.5], [-4, -5.3], [-0.1, -1.3]]],
    [222, -0.5, 8, [[1.3, -11.4], [-3, -10.5], [-2.9, -13.9], [-0.9, -13.9]]],
    [226, -0.4, 10, [[16, -10.7], [8.2, -6.9], [5, -7.4], [8.3, -10.8], [9.4, -13.1], [13.3, -13.1]]],
    [226, -0.3, 9, [[5.7, -11.4], [1.4, -7.4], [-0.9, -8.8], [-1.6, -12.4], [-1.6, -13.2], [3, -13.2]]],
  ],
  far: [
    [272, -0.5, 10, [[25.8, 0.4], [25.7, 5], [18.3, 2.8], [13, -4.4], [11.7, -7.8], [13.5, -10.6], [19.3, -6.4]]],
    [272, -0.5, 9, [[11, -13.8], [12, -7.8], [-2.7, -13.9], [1.2, -18.1], [4.3, -18.5], [7.4, -17.3]]],
    [272, -0.5, 8, [[5.8, -22.7], [4.8, -19.8], [-0.7, -21.7], [1.6, -23.9], [5.4, -23.5]]],
    [272, -0.5, 7, [[2.2, -28.2], [1.7, -25.8], [-1.1, -27], [1, -29.1]]],
    [272, -0.3, 9, [[-1.5, -3.9], [-3.6, -2.9], [-8.5, -5.4], [-8, -7.6], [-3.9, -11.5], [-2.7, -10]]],
    [272, -0.3, 8, [[-2.2, -19.1], [-6.1, -16], [-8.4, -15.2], [-8.1, -20.6], [-4.7, -19.8]]],
    [272, -0.3, 7, [[-2.3, -24.5], [-7.5, -22.8], [-6.9, -25], [-4.8, -27]]],
  ],
};
// Their grass floors: [beat, height, group, outline]
const FLOORS = [
  [222, -0.09, "near", [[3.6, -14], [5.6, -11.4], [5.1, -10.7], [2.8, -8.5], [0.3, -6.5], [5, -2.9], [5.6, -0.6], [1.6, 2.3], [-0.4, 4.1], [-1.7, 0.8], [-4.7, -5.4], [-3.4, -9.4], [-2.1, -10.7], [1.2, -11.6], [-0.8, -14]]],
  [226, -0.07, "near", [[9.3, -13.2], [9.7, -11.9], [6.1, -9.2], [3.9, -3.9], [0.6, -2.5], [-2, -3.7], [-1.3, -6.5], [1.4, -7.6], [5.3, -11.4], [5.2, -13.2]]],
  [272, -0.09, "far", [[1.5, -29.9], [1.4, -26.9], [5.4, -23.3], [3.8, -19.2], [10.7, -9.9], [12.5, -6], [5.5, -2.9], [-4.3, -2.9], [-7.4, -12], [-6.6, -15.6], [-2.2, -19.2], [-4.6, -20.3], [-7.4, -23.1], [-3.1, -25.6], [-4.5, -27.1], [-2.6, -29.9]]],
];

// The wide lawn, as the yellow slats that untwist into it lie
export const LAWN = { wide: 6.3, from: -8, to: 68, top: -0.01, slat: 1.75, slats: 43 };
export const slatFlat = (i) => [225.6 + i * 0.11, 228.2 + i * 0.11];

export const skyShapes = (level) => keep(level, "sky", () => {
  const rand = mulberry32(level.def.seed + 953);
  const pick = (a, b) => a + rand() * (b - a);
  const { centre, beside } = around(level, FIRST);
  const xz = (b, across, ahead) => { const p = beside(b, across, ahead); return [p.x, p.z]; };
  const free = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
  // A rock's top corners [x, z, height], a little uneven
  const chunk = (list, ring, top, deep) => list.push({ ring: ring.map(([x, z]) => [x, z, top - rand() * 0.2]), top, deep });
  // Rough lumps down both sides, for stretches without a traced outline
  const lumps = (list, from, to) => {
    for (let b = from; b < to; b += 1.3) {
      const c = centre(b);
      const round = (x, z, r, y, deep) => chunk(list, Array.from({ length: 5 }, (_, i) => {
        const t = (i / 5) * 6.283 + x, k = r * pick(0.6, 1.3);
        return [x + Math.cos(t) * k, z + Math.sin(t) * k];
      }), y, deep);
      round(c.x + pick(-0.8, 0.8), c.z + pick(-0.8, 0.8), 2.4, -0.62, pick(6, 12));
      for (const side of [-1, 1]) {
        if (rand() < 0.4) continue;
        const off = side * pick(3.6, 5);
        const x = c.x + off * R, z = c.z - off * R;
        if (free(x, z, 1.4)) round(x, z, pick(1.3, 2.2), pick(-1, -0.2), pick(4, 8));
      }
    }
  };
  const out = { near: { chunks: [], floors: [] }, far: { chunks: [], floors: [] } };
  for (const group of ["near", "far"]) {
    if (group === "far") lumps(out.far.chunks, 256.5, 262);
    for (const [b, y, deep, ring] of ISLANDS[group]) chunk(out[group].chunks, ring.map(([a, h]) => xz(b, a, h)), y, deep);
    if (group === "near") lumps(out.near.chunks, 219, 234);
  }
  for (const [b, y, group, ring] of FLOORS) out[group].floors.push({ y, ring: ring.map(([a, h]) => xz(b, a, h)) });
  const strip = (from, to) => [[-LAWN.wide, from], [LAWN.wide, from], [LAWN.wide, to], [-LAWN.wide, to]].map(([a, h]) => xz(236, a, h));
  out.lawn = strip(LAWN.from, LAWN.to);
  out.slats = Array.from({ length: LAWN.slats }, (_, i) => strip(LAWN.from + i * LAWN.slat, LAWN.from + (i + 1) * LAWN.slat));
  // The island under the pyramid
  const { x, z, size } = level.pyramid, mx = x + size / 2, mz = z + size / 2;
  out.disc = Array.from({ length: 13 }, (_, i) => {
    const t = (i / 13) * 6.283 + 0.2, k = pick(27, 31);
    return [mx + Math.cos(t) * k, mz + Math.sin(t) * k];
  });
  return out;
});

/* What holds the line up */

// The part of a triangle of [x, y, z] whose height is in the line's way
function inTheWay(tri, low, high) {
  const cut = (poly, sign, y) => poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length], da = (a[1] - y) * sign, db = (b[1] - y) * sign;
    const out = da <= 0 ? [a] : [];
    if (da * db < 0) out.push(a.map((v, j) => v + ((b[j] - v) * da) / (da - db)));
    return out;
  });
  return cut(cut(tri, -1, low), 1, high).map((p) => [p[0], p[2]]);
}

export function journeyGrounds(level) {
  const out = [];
  const add = (span, pts, top, bottom, from = span[0]) => {
    if (pts.length > 2) out.push({ pts, top, bottom, from: from + FIRST, to: span[1] + FIRST });
  };
  const world = (ring) => ring.map(([a, c]) => P(a, c, 0)).map(([x, , z]) => [x, z]);
  const rock = (span) => (r) => add(span, world(r.ring), mean(r.ring.map((p) => p[2])), r.bottom);
  const box = (span) => (b) => {
    const cos = Math.cos(b.ry), sin = Math.sin(b.ry);
    add(span, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
      const px = (i * b.w) / 2, pz = (j * b.d) / 2;
      return [b.x + px * cos + pz * sin, b.z - px * sin + pz * cos];
    }), b.y + b.h / 2, b.y - b.h / 2);
  };
  const post = (span) => ({ head, lengths }) => {
    if (head < -3.4) return;
    const h = Math.min(head, 0), len = lengths.find((l) => h <= l.high && h >= l.low);
    if (len) add(span, world(len.ring(h)), head, -34);
  };


  const c = canyonShapes(level);
  for (const name of ["floor", "raised", "cliff", "great"]) c[name].forEach(rock(SPAN[name]));
  c.beams.filter((b) => !b.leg || b.y > -1.2).forEach(box(SPAN.beams));
  c.chunks.forEach(box(SPAN.great));
  c.columns.forEach(post(SPAN.beams));
  c.passed.forEach(post(SPAN.passed));
  // Veins lying flat on the floor, and the slanted walls where they come down to the line
  for (const [, at] of c.glow) {
    if (at.every((p) => p[1] > -0.1)) add(SPAN.floor, at.map((p) => [p[0], p[2]]), mean(at.map((p) => p[1])), -1);
  }
  for (const [, at] of [...c.leftwall, ...c.haze]) {
    for (let i = 1; i < at.length - 1; i++) add(SPAN.floor, inTheWay([at[0], at[i], at[i + 1]], -0.3, 0.8), 1, -0.5);
  }

  const bridge = level.segments.find((s) => Math.abs(s.beat - FIRST - 209.5) < 0.01);
  if (bridge) {
    const [dx, dz] = DIRS[bridge.dir], at = (k, side) => [bridge.x + dx * k - dz * side, bridge.z + dz * k + dx * side];
    add(SPAN.bridge, [at(0, -1.65), at(bridge.len, -1.65), at(bridge.len, 1.65), at(0, 1.65)], -0.02, -0.3);
  }
  const sky = skyShapes(level);
  for (const group of ["near", "far"]) {
    for (const k of sky[group].chunks) add(SPAN[group], k.ring.map((p) => [p[0], p[1]]), mean(k.ring.map((p) => p[2])), k.top - k.deep * 0.5);
    for (const f of sky[group].floors) add(SPAN[group], f.ring, f.y, f.y - 3);
  }
  sky.slats.forEach((pts, i) => add([0, SPAN.lawn[0]], pts, LAWN.top, -0.7, slatFlat(i)[1]));
  add(SPAN.lawn, sky.lawn, LAWN.top, -1.5);
  // It has come down from the sky by then.
  add([265.8, 400], sky.disc, -0.13, -13);
  return out;
}
