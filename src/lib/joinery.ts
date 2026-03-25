import Drawing from 'dxf-writer';

export interface JoineryRules {
  edgeOffset: number;
  spacing: number;
  holeDiameter: number;
  materialThickness: number;
}

export interface Part {
  id: string;
  name: string;
  width: number;
  height: number;
  type: 'rectilinear' | 'curved' | 'freeform';
  points?: { x: number; y: number }[]; // For freeform/curved
}

export function generateJoinery(part: Part, rules: JoineryRules) {
  const holes: { x: number; y: number }[] = [];

  if (part.type === 'rectilinear') {
    // Top edge
    for (let x = rules.edgeOffset; x <= part.width - rules.edgeOffset; x += rules.spacing) {
      holes.push({ x, y: part.height });
    }
    // Bottom edge
    for (let x = rules.edgeOffset; x <= part.width - rules.edgeOffset; x += rules.spacing) {
      holes.push({ x, y: 0 });
    }
    // Left edge
    for (let y = rules.edgeOffset; y <= part.height - rules.edgeOffset; y += rules.spacing) {
      holes.push({ x: 0, y });
    }
    // Right edge
    for (let y = rules.edgeOffset; y <= part.height - rules.edgeOffset; y += rules.spacing) {
      holes.push({ x: part.width, y });
    }
  } else if (part.type === 'curved' && part.points) {
    // Simplified: place holes at intervals along the points
    for (let i = 0; i < part.points.length; i += Math.max(1, Math.floor(rules.spacing / 10))) {
      holes.push(part.points[i]);
    }
  }

  return holes;
}

export function generateDXF(part: Part, holes: { x: number; y: number }[], rules: JoineryRules): string {
  const d = new Drawing();
  d.setUnits('Millimeters');

  // Draw Part Outline
  if (part.type === 'rectilinear') {
    d.drawRect(0, 0, part.width, part.height);
  } else if (part.points && part.points.length > 1) {
    for (let i = 0; i < part.points.length - 1; i++) {
      d.drawLine(part.points[i].x, part.points[i].y, part.points[i+1].x, part.points[i+1].y);
    }
    // Close the loop
    d.drawLine(part.points[part.points.length - 1].x, part.points[part.points.length - 1].y, part.points[0].x, part.points[0].y);
  }

  // Draw Holes
  holes.forEach(hole => {
    d.drawCircle(hole.x, hole.y, rules.holeDiameter / 2);
  });

  return d.toDxfString();
}
