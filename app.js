
document.addEventListener("DOMContentLoaded", () => {

const graphModel = {
  nodes: [],
  edges: []
};

const cy = cytoscape({
  container: document.getElementById('cy'),

  elements: [],

  style: [
    {
      selector: 'node',
      style: {
        'background-color': '#4a90e2',
        'label': 'data(label)',
        'text-valign': 'center',
        'color': 'white'
      }
    },
    {
      selector: 'edge',
      style: {
        //'width': 'mapData(strength, 1, 10, 1, 6)',
        'line-color': '#999'
      }
    }
  ],

  layout: { name: 'grid' }
});

const groups = {}; // groupId -> { label, memberIds }

// Settings state
const settings = {
  baseSize: 30,
  sizePerEdge: 10,
  defaultStrength: 5,
  defaultStyle: 'solid',
  inheritance: 'all'
};

let mousepos = { x: 0, y: 0 };
cy.on('mousemove', (e) => {
  mousepos = e.Position;
});

let rawmousepos = { x: 0, y: 0 };
document.addEventListener('mousemove', (e) => {
  rawmousepos = { x: e.clientX, y: e.clientY };
});

let hoveredEdge = null;

function addPerson(position) {
  const id = crypto.randomUUID();
  const node = {
    data: { id, label: "New Person", university: "none" },
    position
  };
  graphModel.nodes.push(node);
  const added = cy.add(node);
  editLabel(added);  // <-- immediately prompt for name
  if (activePaint) added.ungrabify(); // prevent dragging if paint mode is active
  return added; // <-- add this
}

cy.on('dbltap', 'node', (e) => {
  editLabel(e.target);
});


function editLabel(node) {
  const pos = node.renderedPosition();
  const container = document.getElementById('cy').getBoundingClientRect();

  const input = document.createElement('input');
  input.value = node.data('label');
  input.style.cssText = `
    position: absolute;
    left: ${container.left + pos.x - node.renderedWidth() / 2}px;
    top: ${container.top + pos.y - 12}px;
    width: ${Math.max(node.renderedWidth(), 100)}px;
    font-size: 14px;
    text-align: center;
    border: 2px solid #4a90e2;
    border-radius: 4px;
    padding: 2px 4px;
    z-index: 9999;
    background: white;
  `;

  document.body.appendChild(input);
  input.focus();
  input.select();

  function commit() {
    const name = input.value.trim() || node.data('label');
    node.data('label', name);
    const modelNode = graphModel.nodes.find(n => n.data.id === node.id());
    if (modelNode) modelNode.data.label = name;

    if (groups[node.id()]) {
    groups[node.id()].label = name;
  }
    input.remove();
  }

  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') input.remove();
  });
}


function addRelationship(source, target) {
  // Check if an edge already exists between these two nodes in either direction
  const exists = cy.edges().some(edge => 
    (edge.data('source') === source && edge.data('target') === target) ||
    (edge.data('source') === target && edge.data('target') === source)
  );

  if (exists) return;

  const edge = {
    data: {
      id: crypto.randomUUID(),
      source,
      target,
      strength: settings.defaultStrength,
      potential: settings.defaultStyle === 'dashed'
    }
  };

  graphModel.edges.push(edge);
  const added = cy.add(edge);
  updateGroupEdges(source);
  updateGroupEdges(target);

    added.style({
    'line-color': getStrengthColor(settings.defaultStrength),
    'line-style': settings.defaultStyle
    //'width': 2.5
  });
}

function updateNodeSize(node) {
  const degree = node.connectedEdges().length;
  const size = 30 + (degree * 10); // base size 30, +10 per connection
  node.style({ width: size, height: size });
}



cy.on('ehcomplete', (event, sourceNode, targetNode, addedEdge) => {
  addRelationship(sourceNode.id(), targetNode.id());
  cy.remove(addedEdge); // replace temporary edge
});

cy.style().selector('[university = "UofL"]').style({
  'background-color': '#d32f2f'
}).update();


document.addEventListener("keydown", (e) => {
  if (document.activeElement.tagName === 'INPUT') return;
  if (document.activeElement.tagName === 'TEXTAREA') return; // also guard textarea
  if (e.key === "n") {
    e.preventDefault();
    //const ext = cy.extent();
    const container = document.getElementById('cy').getBoundingClientRect();
    const pan = cy.pan();
    const zoom = cy.zoom();

    const graphPos = {
      x: (rawmousepos.x - container.left - pan.x) / zoom,
      y: (rawmousepos.y - container.top - pan.y) / zoom
    };

    const added = addPerson(graphPos);
    setTimeout(() => editLabel(added), 0);
    console.log("Added node at center");
  }
  if (e.key === 'i') {
  if (hoveredNode) {
    if (hoveredNode.data('isGroup')) {
      openGroupPanel(hoveredNode);
    } else {
      openPanel(hoveredNode);
    }
  } else if (hoveredEdge) {
    openEdgePanel(hoveredEdge);
  }
}
  if (e.key === 'd') {
  if (selectedNodes.size !== 2) return;

  const [sourceId, targetId] = [...selectedNodes];
  
  // Use Cytoscape's built-in dijkstra
  const dijkstra = cy.elements().dijkstra({
    root: cy.getElementById(sourceId),
    undirected: true
  });

  const pathToTarget = dijkstra.pathTo(cy.getElementById(targetId));

  if (pathToTarget.length === 0) {
    // No path exists
    cy.nodes().forEach(n => n.style('opacity', 0.2));
    cy.edges().forEach(e => e.style('opacity', 0.2));
    setTimeout(() => {
      cy.nodes().forEach(n => n.style('opacity', 1));
      cy.edges().forEach(e => e.style('opacity', 1));
    }, 2000);
    return;
  }

  // Dim everything first
  cy.nodes().style('opacity', 0.2);
  cy.edges().style('opacity', 0.2);

  // Highlight the path
  pathToTarget.nodes().style({
    'opacity': 1,
    'border-width': 3,
    'border-color': '#f39c12'
  });
  pathToTarget.edges().style({
    'opacity': 1,
    'line-color': '#f39c12'
  });

  // Clear selection
  [...selectedNodes].forEach(id => {
    cy.getElementById(id).style({ 'border-width': 0 });
  });
  selectedNodes.clear();

  // Reset after 3 seconds
  setTimeout(() => {
    cy.nodes().style('opacity', 1);
    cy.edges().forEach(edge => {
      edge.style({
        'opacity': 1,
        'line-color': getStrengthColor(edge.data('strength') || 5)
      });
    });
    cy.nodes().forEach(node => {
      node.style({
        'border-width': 0,
        'background-color': getInstitutionColor(node.data('institution'))
      });
    });
  }, 3000);
}
  if (e.key === 'g') {
    createGroup();
  }
  if (e.key === 'w') {
  if (selectedNodes.size < 2) return;
  
  const ids = [...selectedNodes];
  
  // Connect every pair
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      addRelationship(ids[i], ids[j]);
    }
  }

  // Clear selection
  ids.forEach(id => {
    cy.getElementById(id).style({ 'border-width': 0, 'border-color': '#000' });
  });
  selectedNodes.clear();
}

if (e.key === 't') {
  if (selectedNodes.size < 1) return;

  if (!tieGroup) {
    // First press of "t" — store first group and wait
    tieGroup = [...selectedNodes];
    // Turn them a different color so user knows they're "waiting"
    tieGroup.forEach(id => {
      cy.getElementById(id).style({ 'border-width': 3, 'border-color': '#1abc9c' });
    });
    selectedNodes.clear();
  } else {
    // Second press of "t" — connect every node in tieGroup to every node in selectedNodes
    const secondGroup = [...selectedNodes];
    tieGroup.forEach(id1 => {
      secondGroup.forEach(id2 => {
        addRelationship(id1, id2);
      });
    });

    // Clear everything
    tieGroup.forEach(id => {
      cy.getElementById(id).style({ 'border-width': 0, 'border-color': '#000' });
    });
    secondGroup.forEach(id => {
      cy.getElementById(id).style({ 'border-width': 0, 'border-color': '#000' });
    });
    tieGroup = null;
    selectedNodes.clear();
  }
}

if (e.key === 'Escape' && tieGroup) {
  tieGroup.forEach(id => {
    cy.getElementById(id).style({ 'border-width': 0, 'border-color': '#000' });
  });
  tieGroup = null;
  selectedNodes.clear();
}
});

let edgeSource = null;

// Highlight edge on hover
cy.on('mouseover', 'edge', (e) => {
  e.target.style('line-color', '#e74c3c');
});

cy.on('mouseout', 'edge', (e) => {

    if (panelNode && e.target.connectedNodes().has(panelNode)) {
    e.target.style('line-color', '#52fa1f');
  } else {
    e.target.style('line-color', '#999');
  }
});

cy.on('mouseover', 'edge', (e) => {
  hoveredEdge = e.target;
  e.target.style('line-color', '#e74c3c');
});

cy.on('mouseout', 'edge', (e) => {
  hoveredEdge = null;
  if (panelNode && e.target.connectedNodes().has(panelNode)) {
    e.target.style('line-color', '#f39c12');
  } else {
    e.target.style('line-color', getStrengthColor(e.target.data('strength') || 5));
  }
});

cy.on('mouseover', 'node', (e) => {
  e.target.style({'background-color': '#42e73c'});
});

cy.on('mouseout', 'node', (e) => {
  const institution = e.target.data('institution');
  e.target.style('background-color', getInstitutionColor(institution));
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Delete') {
    const selectedEdges = cy.$('edge:selected');
    const selectedNodes = cy.$('node:selected');

  if (edgeSource && selectedNodes.has(edgeSource)) {
    edgeSource.style({ 'border-width': 0, 'border-color': '#000' });
    edgeSource = null;
  }

    selectedEdges.forEach(edge => {
      graphModel.edges = graphModel.edges.filter(ed => ed.data.id !== edge.id());
    });

    selectedNodes.forEach(node => {
      // Also remove any edges connected to this node
      const connectedEdges = node.connectedEdges();
      connectedEdges.forEach(edge => {
        graphModel.edges = graphModel.edges.filter(ed => ed.data.id !== edge.id());
      });
      graphModel.nodes = graphModel.nodes.filter(nd => nd.data.id !== node.id());
    });

    selectedNodes.forEach(node => {
  const nodeId = node.id();
  // Remove from any group it belongs to
  Object.entries(groups).forEach(([groupId, group]) => {
    if (group.memberIds.includes(nodeId)) {
      group.memberIds = group.memberIds.filter(id => id !== nodeId);
      updateGroupProgressDisplay(groupId);
    }
  });
});

    cy.remove(selectedNodes);
    cy.remove(selectedEdges);


  }
});

cy.on('add remove', 'edge', (e) => {
  const edge = e.target;
  const sourceId = edge.data('source');
  const targetId = edge.data('target');
  
  const source = cy.getElementById(sourceId);
  const target = cy.getElementById(targetId);
  
  if (source) updateNodeSize(source);
  if (target) updateNodeSize(target);
});

// Institution -> color mapping
const institutionColors = {};
const colorPalette = [
  '#e74c3c', '#2ecc71', '#9b59b6', '#f39c12',
  '#1abc9c', '#e67e22', '#34495e', '#e91e63'
];

function getInstitutionColor(institution) {
  if (!institution || institution.trim() === '') return '#4a90e2'; // default blue
  const key = institution.trim().toLowerCase();
  if (!institutionColors[key]) {
    const index = Object.keys(institutionColors).length % colorPalette.length;
    institutionColors[key] = colorPalette[index];
  }
  return institutionColors[key];
}

// Panel logic
const panel = document.getElementById('info-panel');
let panelNode = null;

function openPanel(node) {
  panelNode = node;
  const data = node.data();
  refreshTagDisplay();

  document.getElementById('panel-name').textContent = data.label || 'Unnamed';
  document.getElementById('panel-institution').value = data.institution || '';
  document.getElementById('panel-role').value = data.role || '';
  document.getElementById('panel-email').value = data.email || '';
  document.getElementById('panel-comments').value = data.comments || '';

  panel.classList.add('open');
  node.connectedEdges().style('line-color', '#52fa1f'); // highlight edges  
}

function closePanel() {
  if (panelNode) {
    panelNode.connectedEdges().style('line-color', '#999'); // reset edge colors
  }
  panel.classList.remove('open');
  panelNode = null;
}

document.getElementById('panel-close').addEventListener('click', closePanel);

// Save changes back to node as user types
['institution', 'role', 'email', 'comments'].forEach(field => {
  document.getElementById(`panel-${field}`).addEventListener('input', (e) => {
    if (!panelNode) return;
    panelNode.data(field, e.target.value);

    // Update model
    const modelNode = graphModel.nodes.find(n => n.data.id === panelNode.id());
    if (modelNode) modelNode.data[field] = e.target.value;

    // Update color if institution changed
    if (field === 'institution') {
      panelNode.style('background-color', getInstitutionColor(e.target.value));
    }
  });
});

// Open panel on "i" while hovering a node
let hoveredNode = null;

cy.on('mouseover', 'node', (e) => {
  hoveredNode = e.target;
});

cy.on('mouseout', 'node', (e) => {
  hoveredNode = null;
});

function saveGraph() {
  const data = {
    nodes: graphModel.nodes,
    edges: graphModel.edges,
    institutionColors,
    tagColors,
    groups,
    paints,
    settings,
    goldenStandard
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'network.json';
  a.click();
  URL.revokeObjectURL(url);
}

function loadGraph(file) {
  const reader = new FileReader();

  reader.onload = (e) => {
    const data = JSON.parse(e.target.result);

    // Clear existing graph
    cy.elements().remove();
    graphModel.nodes = [];
    graphModel.edges = [];
    Object.keys(groups).forEach(k => delete groups[k]);
    Object.keys(institutionColors).forEach(k => delete institutionColors[k]);

    // Restore institution colors
    if (data.institutionColors) {
      Object.assign(institutionColors, data.institutionColors);
    }
    if (data.tagColors) Object.assign(tagColors, data.tagColors);
    if (data.paints) {
      Object.assign(paints, data.paints);
      renderPaintList();
    }
    if (data.settings) Object.assign(settings, data.settings);
    if (data.goldenStandard) {
      Object.assign(goldenStandard, data.goldenStandard);
      renderGoldenStandard();
      updateAllGroupProgress();
    }

    // Add regular nodes first
    graphModel.nodes = data.nodes;
    cy.add(data.nodes);

    // Add group nodes after members exist so positions are correct
    if (data.groups) {
      Object.assign(groups, data.groups);
      Object.entries(data.groups).forEach(([groupId, group]) => {
        const memberNodes = group.memberIds
          .map(id => cy.getElementById(id))
          .filter(n => n.length > 0);

        const avgPos = memberNodes.reduce((acc, n) => {
          const pos = n.position();
          return { x: acc.x + pos.x, y: acc.y + pos.y };
        }, { x: 0, y: 0 });

        cy.add({
          data: { id: groupId, label: group.label, isGroup: true },
          position: {
            x: memberNodes.length ? avgPos.x / memberNodes.length : 0,
            y: memberNodes.length ? avgPos.y / memberNodes.length : 0
          },
          style: {
            'background-color': '#9b59b6',
            'shape': 'roundrectangle',
            'width': 80,
            'height': 40
          }
        });
      });
    }

    if (data.paints) {
      Object.assign(paints, data.paints);
      renderPaintList();
  } 

    // Add valid edges only
    graphModel.edges = data.edges;
    const validIds = new Set(cy.nodes().map(n => n.id()));
    const validEdges = data.edges.filter(edge =>
      validIds.has(edge.data.source) && validIds.has(edge.data.target)
    );
    cy.add(validEdges);

    // Reapply all styles
    cy.nodes().forEach(node => {
      node.style('background-color', getInstitutionColor(node.data('institution')));
      updateNodeSize(node);
    });

    cy.edges().forEach(edge => {
      const strength = edge.data('strength') || 5;
      const potential = edge.data('potential') || false;
      edge.style({
        'line-color': getStrengthColor(strength),
        'line-style': potential ? 'dashed' : 'solid'
      });
    });

    cy.fit();
  };

  reader.readAsText(file);
}

document.getElementById('btn-save').addEventListener('click', saveGraph);

document.getElementById('btn-load').addEventListener('click', () => {
  document.getElementById('file-input').click();
});

document.getElementById('file-input').addEventListener('change', (e) => {
  if (e.target.files.length) loadGraph(e.target.files[0]);
});

// Map strength 1-10 to a green color
function getStrengthColor(strength) {

  if (strength < 1) return '#999'; 
  const t = (strength - 1) / 9; // 0 to 1
  const r = Math.round(200 - (170 * t)); // 200 -> 30
  const g = Math.round(220 - (60 * t));  // 220 -> 160  
  const b = Math.round(180 - (160 * t)); // 180 -> 20
  return `rgb(${r}, ${g}, ${b})`;
}

// Edge panel logic
const edgePanel = document.getElementById('edge-panel');
let panelEdge = null;

function openEdgePanel(edge) {
  panelEdge = edge;

  const strength = edge.data('strength') || 5;
  const potential = edge.data('potential') || false;

  document.getElementById('panel-strength').value = strength;
  document.getElementById('strength-display').textContent = strength;
  document.getElementById('panel-potential').checked = potential;
  document.getElementById('edge-panel-comments').value = edge.data('comments') || '';
  
  edgePanel.classList.add('open');
}

function closeEdgePanel() {
  edgePanel.classList.remove('open');
  panelEdge = null;
}

document.getElementById('edge-panel-close').addEventListener('click', closeEdgePanel);

// Strength slider
document.getElementById('panel-strength').addEventListener('input', (e) => {
  if (!panelEdge) return;
  const strength = parseInt(e.target.value);
  document.getElementById('strength-display').textContent = strength;

  panelEdge.data('strength', strength);
  panelEdge.style('line-color', getStrengthColor(strength));
  //remove panelEdge.style('width', Math.max(1, strength / 2));

  const modelEdge = graphModel.edges.find(ed => ed.data.id === panelEdge.id());
  if (modelEdge) modelEdge.data.strength = strength;
});

// Potential toggle
document.getElementById('panel-potential').addEventListener('change', (e) => {
  if (!panelEdge) return;
  const potential = e.target.checked;

  panelEdge.data('potential', potential);
  panelEdge.style('line-style', potential ? 'dashed' : 'solid');

  const modelEdge = graphModel.edges.find(ed => ed.data.id === panelEdge.id());
  if (modelEdge) modelEdge.data.potential = potential;
});

document.getElementById('edge-panel-comments').addEventListener('input', (e) => {
  if (!panelEdge) return;
  panelEdge.data('comments', e.target.value);
  const modelEdge = graphModel.edges.find(ed => ed.data.id === panelEdge.id());
  if (modelEdge) modelEdge.data.comments = e.target.value;
});



let selectedNodes = new Set();
let panelGroup = null;

let tieGroup = null; // first batch of shift-clicked nodes waiting to be tied

// Track shift-clicked nodes for grouping
cy.on('tap', 'node', (e) => {
  // Apply paint on node tap when paint mode is active
  if (activePaint) { applyPaint(e.target); return; }
  if (e.originalEvent.shiftKey) {
    const node = e.target;
    if (node.data('isGroup')) return; // don't allow selecting group nodes for grouping
    if (selectedNodes.has(node.id())) {
      selectedNodes.delete(node.id());
      node.style('border-width', 0);
    } else {
      selectedNodes.add(node.id());
      node.style({ 'border-width': 3, 'border-color': '#9b59b6' });
    }
    return; // don't treat as edge source click
  }


    if (tieGroup) {
    tieGroup.forEach(id => {
      addRelationship(id, e.target.id());
    });
    tieGroup.forEach(id => {
      cy.getElementById(id).style({ 'border-width': 0, 'border-color': '#000' });
    });
    tieGroup = null;
    selectedNodes.clear();
    return;
  }


    if (!edgeSource) {
    edgeSource = e.target;
    edgeSource.style({'border-width': 3,
                      'border-color': '#c8baba'
    });
    edgeSource.connectedEdges().style('line-color', '#999'); // reset edge colors

  } else {
    if (e.target.id() === edgeSource.id()) {
      // Clicked the same node — cancel selection
      edgeSource.style({'border-width': 0, 'border-color': '#000000'});
      edgeSource = null;
      return;
    }
    addRelationship(edgeSource.id(), e.target.id());
    edgeSource.style({'border-width': 0, 'border-color': '#000000'});
    edgeSource = null;
  }
});

function createGroup() {
  // Filter out any group nodes that snuck in
  const memberIds = [...selectedNodes].filter(id => !cy.getElementById(id).data('isGroup'));
  if (selectedNodes.size < 2) return;

  const groupId = crypto.randomUUID();
  const label = "New Group";

  groups[groupId] = {
    label,
    memberIds,
    collapsed: false
  };

  // Add group node
  const avgPos = memberIds.reduce((acc, id) => {
    const pos = cy.getElementById(id).position();
    return { x: acc.x + pos.x, y: acc.y + pos.y };
  }, { x: 0, y: 0 });

  cy.add({
    data: { id: groupId, label, isGroup: true },
    position: {
      x: avgPos.x / memberIds.length,
      y: avgPos.y / memberIds.length
    },
    style: {
      'background-color': '#9b59b6',
      'shape': 'roundrectangle',
      'width': 80,
      'height': 40
    }
  });


  // Clear selection styling
  memberIds.forEach(id => {
    cy.getElementById(id).style({ 'border-width': 0 });
  });

  // Prompt for group name inline
  const groupNode = cy.getElementById(groupId);
  setTimeout(() => editLabel(groupNode), 0);

   // Collect all external nodes any member is connected to
  const externalTargets = new Map();
  memberIds.forEach(id => {
    cy.getElementById(id).connectedEdges().forEach(edge => {
      const sourceId = edge.data('source');
      const targetId = edge.data('target');
      const otherId = sourceId === id ? targetId : sourceId;
      const potential = edge.data('potential') || false;

      // Only add if the other node is not also in the group
      if (!memberIds.includes(otherId)) {
        // Check inheritance setting
      if (settings.inheritance === 'none') return;
      if (settings.inheritance === 'solid' && potential) return;
      if (settings.inheritance === 'dashed' && !potential) return;
      const existing = externalTargets.get(otherId);
      //const potential = edge.data('potential') || false;
      externalTargets.set(otherId, existing === false ? false : potential);
      }
    });
  });

  // Add inherited edges from group node to each external node
externalTargets.forEach((potential, targetId) => {
  const edge = {
    data: {
      id: crypto.randomUUID(),
      source: groupId,
      target: targetId,
      strength: 5,
      potential
    }
  };
  graphModel.edges.push(edge);
  const added = cy.add(edge);
  added.style({
    'line-color': getStrengthColor(5),
    'line-style': potential ? 'dashed' : 'solid'
  });
});

  selectedNodes.clear();
  updateAllGroupProgress();
}

function openGroupPanel(node) {
  const groupId = node.id();
  const group = groups[groupId];
  // At the start of the memberIds.forEach in openGroupPanel:
  group.memberIds = group.memberIds.filter(id => cy.getElementById(id).length > 0);
  if (!group) return;

  panelGroup = node;
  document.getElementById('group-panel-label').value = group.label;
  document.getElementById('group-panel-name').textContent = group.label;
  document.getElementById('group-panel-comments').value = group.comments || '';

  // Populate members
  const memberList = document.getElementById('group-member-list');
  memberList.innerHTML = '';
  
  group.memberIds.forEach(id => {
  const member = cy.getElementById(id);
  const data = member.data();

  const li = document.createElement('li');
  li.style.cssText = 'display:flex; align-items:center; justify-content:space-between;';

  const name = document.createElement('span');
  name.textContent = data.label || 'Unnamed';

  const removeBtn = document.createElement('button');
  removeBtn.textContent = '✕';
  removeBtn.style.cssText = 'background:none; border:none; color:#ccc; cursor:pointer; font-size:13px;';
  removeBtn.addEventListener('mouseover', () => removeBtn.style.color = '#e74c3c');
  removeBtn.addEventListener('mouseout', () => removeBtn.style.color = '#ccc');

  removeBtn.addEventListener('click', () => {
    // Remove from group
    group.memberIds = group.memberIds.filter(mid => mid !== id);

    // If group is collapsed, make the node visible again
    if (group.collapsed) {
      member.style('display', 'element');
    }

    updateGroupProgressDisplay(panelGroup.id());

    // Refresh the panel
    openGroupPanel(panelGroup);
  });

  li.appendChild(name);
  li.appendChild(removeBtn);
  memberList.appendChild(li);
});
  
  const emailList = document.getElementById('group-email-list');
  emailList.innerHTML = '';
  
  const institutionList = document.getElementById('group-institution-list');
  institutionList.innerHTML = '';
  
  const institutions = new Set();
  group.memberIds = group.memberIds.filter(id => cy.getElementById(id).length > 0);
  group.memberIds.forEach(id => {
    const member = cy.getElementById(id);
    const data = member.data();
    
  // After the institutions section in openGroupPanel:
const groupTagContainer = document.getElementById('group-tag-container');
groupTagContainer.innerHTML = '';

const tagCounts = {};
group.memberIds.forEach(id => {
  const member = cy.getElementById(id);
  const tags = member.data('tags') || [];
  tags.forEach(tag => {
    tagCounts[tag] = (tagCounts[tag] || 0) + 1;
  });
});

Object.entries(tagCounts).forEach(([tag, count]) => {
  const chip = document.createElement('span');
  chip.className = 'tag-chip';
  chip.style.background = getTagColor(tag);
  chip.textContent = count > 1 ? `${tag} ×${count}` : tag;
  groupTagContainer.appendChild(chip);
});

    // Email
    if (data.email) {
      const eli = document.createElement('li');
      eli.textContent = `${data.label}: ${data.email}`;
      emailList.appendChild(eli);
    }

    // Collect unique institutions
    if (data.institution) {
      institutions.add(data.institution.trim());
    }
  });

  // Populate unique institutions with colored dots
  institutions.forEach(inst => {
    const ili = document.createElement('li');
    const dot = document.createElement('span');
    dot.style.cssText = `
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: ${getInstitutionColor(inst)};
      margin-right: 6px;
    `;
    ili.appendChild(dot);
    ili.appendChild(document.createTextNode(inst));
    institutionList.appendChild(ili);
  });

  // Show correct button
  document.getElementById('group-collapse-btn').style.display = group.collapsed ? 'none' : 'block';
  document.getElementById('group-expand-btn').style.display = group.collapsed ? 'block' : 'none';

  document.getElementById('group-panel').classList.add('open');
}

document.getElementById('group-panel-comments').addEventListener('input', (e) => {
  if (!panelGroup) return;
  const group = groups[panelGroup.id()];
  if (group) group.comments = e.target.value;
});

function closeGroupPanel() {
  document.getElementById('group-panel').classList.remove('open');
  panelGroup = null;
}

function collapseGroup(groupId) {
  const group = groups[groupId];
  if (!group) return;

  // Hide member nodes
  group.memberIds.forEach(id => {
    const node = cy.getElementById(id);
    node.style('display', 'none');
    node.connectedEdges().forEach(edge => {
      const otherId = edge.data('source') === id ? edge.data('target') : edge.data('source');
      if (group.memberIds.includes(otherId)) {
        edge.style('display', 'none');
      }
    });
  });

   // Show group node
  cy.getElementById(groupId).style('display', 'element');
  cy.getElementById(groupId).connectedEdges().style('display', 'element');

  group.collapsed = true;
  document.getElementById('group-collapse-btn').style.display = 'none';
  document.getElementById('group-expand-btn').style.display = 'block';
}

function expandGroup(groupId) {
  const group = groups[groupId];
  if (!group) return;

  // Show member nodes
  group.memberIds.forEach(id => {
    const node = cy.getElementById(id);
    node.style('display', 'element');
    node.connectedEdges().forEach(edge => {
      const otherId = edge.data('source') === id ? edge.data('target') : edge.data('source');
      if (group.memberIds.includes(otherId)) {
        edge.style('display', 'element');
      }
    });
  });

    // Hide group node and its abstract edges
  cy.getElementById(groupId).style('display', 'none');
  cy.getElementById(groupId).connectedEdges().style('display', 'none');

  group.collapsed = false;
  document.getElementById('group-collapse-btn').style.display = 'block';
  document.getElementById('group-expand-btn').style.display = 'none';
}

// Group name editing
document.getElementById('group-panel-label').addEventListener('input', (e) => {
  if (!panelGroup) return;
  const group = groups[panelGroup.id()];
  group.label = e.target.value;
  panelGroup.data('label', e.target.value);
  document.getElementById('group-panel-name').textContent = e.target.value;
});

document.getElementById('group-collapse-btn').addEventListener('click', () => {
  if (panelGroup) collapseGroup(panelGroup.id());
});

document.getElementById('group-expand-btn').addEventListener('click', () => {
  if (panelGroup) expandGroup(panelGroup.id());
});

document.getElementById('group-panel-close').addEventListener('click', closeGroupPanel);

document.getElementById('btn-show-all').addEventListener('click', () => {
  // Show group nodes and their edges
  Object.keys(groups).forEach(groupId => {
    const groupNode = cy.getElementById(groupId);
    groupNode.style('display', 'element');
    groupNode.connectedEdges().style('display', 'element');
  });

  // Belt-and-suspenders: make sure all individual nodes are visible too
  cy.elements().style('display', 'element');
});

let allGroupsCollapsed = false;

document.getElementById('btn-toggle-groups').addEventListener('click', () => {
  allGroupsCollapsed = !allGroupsCollapsed;

  Object.keys(groups).forEach(groupId => {
    if (allGroupsCollapsed) {
      collapseGroup(groupId);
    } else {
      expandGroup(groupId);
    }
  });

  document.getElementById('btn-toggle-groups').textContent = 
    allGroupsCollapsed ? 'Expand All Groups' : 'Collapse All Groups';
});

function updateGroupEdges(nodeId) {
  Object.entries(groups).forEach(([groupId, group]) => {
    if (!group.memberIds.includes(nodeId)) return;

    // This node is in a group — check its new edges
    cy.getElementById(nodeId).connectedEdges().forEach(edge => {
      const sourceId = edge.data('source');
      const targetId = edge.data('target');
      const otherId = sourceId === nodeId ? targetId : sourceId;

      // Skip if the other end is also in the group
      if (group.memberIds.includes(otherId)) return;

      // Skip if the group already has an edge to this node
      const alreadyConnected = cy.getElementById(groupId).connectedEdges().some(e =>
        (e.data('source') === groupId && e.data('target') === otherId) ||
        (e.data('target') === groupId && e.data('source') === otherId)
      );
      if (alreadyConnected) return;

      // Check inheritance setting
      const potential = edge.data('potential') || false;
      if (settings.inheritance === 'none') return;
      if (settings.inheritance === 'solid' && potential) return;
      if (settings.inheritance === 'dashed' && !potential) return;

      // Add the inherited edge
      const newEdge = {
        data: {
          id: crypto.randomUUID(),
          source: groupId,
          target: otherId,
          strength: edge.data('strength') || 5,
          potential
        }
      };
      graphModel.edges.push(newEdge);
      const added = cy.add(newEdge);
      added.style({
        'line-color': getStrengthColor(newEdge.data.strength),
        'line-style': potential ? 'dashed' : 'solid'
      });
    });
  });
}

cy.on('dragfreeon', 'node', (e) => {
  const dragged = e.target;
  const position = dragged.position();

  // Find if we're dropping onto a group node
  const target = cy.nodes().filter(node => {
    if (node.id() === dragged.id()) return false;
    if (!node.data('isGroup')) return false;
    if (dragged.data('isGroup')) return false; // prevent group-in-group

    const pos = node.position();
    const w = node.renderedWidth();
    const h = node.renderedHeight();

    // Check if dragged node's position overlaps with group node
    return (
      Math.abs(position.x - pos.x) < w / 2 &&
      Math.abs(position.y - pos.y) < h / 2
    );
  });

  if (target.length === 0) return;

  const groupNode = target[0];
  const groupId = groupNode.id();
  const group = groups[groupId];

  // Don't add if already a member
  if (group.memberIds.includes(dragged.id())) return;

  // Add to group
  group.memberIds.push(dragged.id());

  // Inherit any external connections the new member has
  dragged.connectedEdges().forEach(edge => {
    const sourceId = edge.data('source');
    const targetId = edge.data('target');
    const otherId = sourceId === dragged.id() ? targetId : sourceId;

    // Only add if external to the group and not already connected
    if (!group.memberIds.includes(otherId) || otherId === dragged.id()) {
      const alreadyConnected = groupNode.connectedEdges().some(e => {
        return (e.data('source') === groupId && e.data('target') === otherId) ||
               (e.data('target') === groupId && e.data('source') === otherId);
      });
      if (!alreadyConnected && otherId !== groupId) {
        addRelationship(groupId, otherId);
      }
    }
  });

  // Flash the group node to give feedback
  groupNode.style('border-width', 4);
  groupNode.style('border-color', '#9b59b6');
  setTimeout(() => groupNode.style('border-width', 0), 500);

  // If group is currently collapsed, hide the new member
  if (group.collapsed) {
    dragged.style('display', 'none');
  }

  // Update member list if group panel is open for this group
  if (panelGroup && panelGroup.id() === groupId) {
    const list = document.getElementById('group-member-list');
    const li = document.createElement('li');
    li.textContent = dragged.data('label') || 'Unnamed';
    list.appendChild(li);
  }
  //updateAllGroupProgress();
});

document.getElementById('btn-help').addEventListener('click', () => {
  document.getElementById('help-panel').classList.toggle('open');
});

document.getElementById('help-panel-close').addEventListener('click', () => {
  document.getElementById('help-panel').classList.remove('open');
});

document.getElementById('btn-clear').addEventListener('click', () => {
  const confirmed = confirm('Are you sure you want to clear the entire graph? This cannot be undone.');
  if (!confirmed) return;

  // Clear Cytoscape
  cy.elements().remove();

  // Reset all state
  graphModel.nodes = [];
  graphModel.edges = [];
  Object.keys(groups).forEach(key => delete groups[key]);
  Object.keys(institutionColors).forEach(key => delete institutionColors[key]);
  selectedNodes.clear();
  edgeSource = null;
  panelNode = null;
  panelEdge = null;
  panelGroup = null;

  // Close any open panels
  document.getElementById('info-panel').classList.remove('open');
  document.getElementById('edge-panel').classList.remove('open');
  document.getElementById('group-panel').classList.remove('open');

  // Reset group toggle button
  allGroupsCollapsed = false;
  document.getElementById('btn-toggle-groups').textContent = 'Collapse All Groups';
});

function loadStarterNetwork() {
  // Nodes
  const people = [
    { id: 'p1', label: 'Lenny Vonnegut', institution: 'Oberlin', role: 'Professor', email: 'Vonny@lizard.edu', comments: 'Leading researcher in network theory.', position: { x: 300, y: 200 } },
    { id: 'p2', label: 'Jenny L. Borges', institution: 'University of Toronto', role: 'PhD Student', email: 'circularAvenues@buenosaires.edu', comments: 'He likes labyrinthes.', position: { x: 450, y: 350 } },
    { id: 'p3', label: 'Leonardo Szymborska', institution: 'Stanford', role: 'Professor', email: 'Lsz@birthday.edu', comments: 'Aloofy Precise.', position: { x: 150, y: 350 } },
    { id: 'p4', label: 'Daisy Bell', institution: 'Stanford', role: 'Researcher', email: 'DBell@bell.labs.edu', comments: 'Bycicle Built for Two.', position: { x: 150, y: 500 } },
    { id: 'p5', label: 'P.D.Q. Bach', institution: 'Oberlin', role: 'Professor', email: 'SeventeenTwelve@overture.org', comments: 'The greatest son of J.S. Bach.', position: { x: 500, y: 150 } },
  ];

  people.forEach(p => {
    const node = {
      data: {
        id: p.id,
        label: p.label,
        institution: p.institution,
        role: p.role,
        email: p.email,
        comments: p.comments
      },
      position: p.position
    };
    graphModel.nodes.push(node);
    const added = cy.add(node);
    added.style('background-color', getInstitutionColor(p.institution));
  });

  // Edges
  const edges = [
    { source: 'p1', target: 'p2', strength: 9, potential: false },  // strong advising relationship
    { source: 'p1', target: 'p3', strength: 7, potential: false },  // solid collaboration
    { source: 'p3', target: 'p4', strength: 8, potential: false },  // close colleagues
    { source: 'p1', target: 'p5', strength: 3, potential: true },   // potential — met once
    { source: 'p2', target: 'p4', strength: 4, potential: false },  // weak cross-institution link
  ];

  edges.forEach(e => {
    const edge = {
      data: {
        id: crypto.randomUUID(),
        source: e.source,
        target: e.target,
        strength: e.strength,
        potential: e.potential
      }
    };
    graphModel.edges.push(edge);
    const added = cy.add(edge);
    added.style({
      'line-color': getStrengthColor(e.strength),
      'line-style': e.potential ? 'dashed' : 'solid'
    });
  });

  // Group: MIT team
  const groupId = 'g1';
  groups[groupId] = {
    label: 'Robertsbridge Codex Guys',
    memberIds: ['p1', 'p2'],
    collapsed: false,
    comments: 'Core RoadHouse research group.'
  };

  cy.add({
    data: { id: groupId, label: 'Robertsbridge Codex Guys', isGroup: true },
    position: { x: 375, y: 275 },
    style: {
      'background-color': '#9b59b6',
      'shape': 'roundrectangle',
      'width': 80,
      'height': 40
    }
  });

  // Inherit external connections for the group
  const memberIds = ['p1', 'p2'];
  const externalTargets = new Map();
  memberIds.forEach(id => {
    cy.getElementById(id).connectedEdges().forEach(edge => {
      const sourceId = edge.data('source');
      const targetId = edge.data('target');
      const otherId = sourceId === id ? targetId : sourceId;
      if (!memberIds.includes(otherId)) {
        const existing = externalTargets.get(otherId);
        const potential = edge.data('potential') || false;
        externalTargets.set(otherId, existing === false ? false : potential);
      }
    });
  });
  
  // Add inherited edges with correct potential value
externalTargets.forEach((potential, targetId) => {
  const edge = {
    data: {
      id: crypto.randomUUID(),
      source: groupId,
      target: targetId,
      strength: 5,
      potential
    }
  };
  graphModel.edges.push(edge);
  const added = cy.add(edge);
  added.style({
    'line-color': getStrengthColor(5),
    'line-style': potential ? 'dashed' : 'solid'
  });
});
  cy.fit();
}

// Load the starter network on page load
const existing = localStorage.getItem('network');
if (!existing) {
  loadStarterNetwork();
}

const paints = {};
let activePaint = null;

function renderPaintList() {
  const list = document.getElementById('paint-list');
  list.innerHTML = '';

  if (Object.keys(paints).length === 0) {
    list.innerHTML = '<div style="font-size:13px;color:#999;">No paints yet.</div>';
    return;
  }

  Object.entries(paints).forEach(([id, paint]) => {
    const item = document.createElement('div');
    item.className = 'paint-item' + (activePaint === id ? ' active' : '');

    const swatch = document.createElement('div');
    swatch.className = 'paint-swatch';
    swatch.style.background = getInstitutionColor(paint.institution);

    const labelEl = document.createElement('div');
    labelEl.className = 'paint-item-label';
    labelEl.textContent = paint.name;

    const sub = document.createElement('div');
    sub.className = 'paint-item-sub';
    sub.textContent = [paint.role, paint.institution].filter(Boolean).join(' · ');

    const del = document.createElement('button');
    del.className = 'paint-delete';
    del.textContent = '✕';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      delete paints[id];
      if (activePaint === id) deactivatePaint();
      renderPaintList();
    });

    item.appendChild(swatch);
    item.appendChild(labelEl);
    item.appendChild(sub);
    item.appendChild(del);

    // Click to activate/deactivate
    item.addEventListener('click', () => {
      if (activePaint === id) {
        deactivatePaint();
      } else {
        activePaint = id;
        document.body.classList.add('paint-mode');
        cy.nodes().forEach(n => n.ungrabify());
        renderPaintList();
      }
    });

    list.appendChild(item);
  });
}

function deactivatePaint() {
  activePaint = null;
  document.body.classList.remove('paint-mode');
  cy.nodes().forEach(n => n.grabify());
  renderPaintList();
}

function applyPaint(node) {
  const paint = paints[activePaint];
  if (!paint) return;

  node.data('institution', paint.institution);
  node.data('role', paint.role);
  node.data('comments', paint.comments);
  node.style('background-color', getInstitutionColor(paint.institution));

  // Merge tags
  const existingTags = node.data('tags') || [];
  const paintTags = paint.tags || [];
  const mergedTags = [...new Set([...existingTags, ...paintTags])];
  node.data('tags', mergedTags);
  modelNode.data.tags = mergedTags;
  // Sync to graphModel
  const modelNode = graphModel.nodes.find(n => n.data.id === node.id());
  if (modelNode) {
    modelNode.data.institution = paint.institution;
    modelNode.data.role = paint.role;
    modelNode.data.comments = paint.comments;
    //renderTagChips(mergedTags, 'tag-container', (tag) => removeTagFromNode(node, tag))
    refreshTagDisplay();
  }

    // If this node's panel is currently open, refresh it
  if (panelNode && panelNode.id() === node.id()) {
    document.getElementById('panel-institution').value = paint.institution || '';
    document.getElementById('panel-role').value = paint.role || '';
    document.getElementById('panel-comments').value = paint.comments || '';
  }

  // Flash border to confirm paint was applied
  node.style({ 'border-width': 3, 'border-color': '#f39c12' });
  setTimeout(() => node.style({ 'border-width': 0 }), 400);
}

// Add paint button
document.getElementById('btn-add-paint').addEventListener('click', () => {
  const name = document.getElementById('new-paint-name').value.trim();
  if (!name) return;

  const id = crypto.randomUUID();
  paints[id] = {
    name,
    institution: document.getElementById('new-paint-institution').value.trim(),
    role: document.getElementById('new-paint-role').value.trim(),
    tags: [...newPaintTags],
    comments: document.getElementById('new-paint-comments').value.trim()
  };

  // Clear form
  document.getElementById('new-paint-name').value = '';
  document.getElementById('new-paint-institution').value = '';
  document.getElementById('new-paint-role').value = '';
  document.getElementById('new-paint-comments').value = '';

  newPaintTags = [];
  renderPaintTagChips();

  renderPaintList();
});

// Toggle paint panel
document.getElementById('btn-paint-panel').addEventListener('click', () => {
  document.getElementById('paint-panel').classList.toggle('open');
});

document.getElementById('paint-panel-close').addEventListener('click', () => {
  document.getElementById('paint-panel').classList.remove('open');
});

// Global tag color registry so tags have consistent colors everywhere
const tagColors = {};
const tagPalette = [
  '#e74c3c', '#3498db', '#2ecc71', '#f39c12',
  '#9b59b6', '#1abc9c', '#e67e22', '#e91e63',
  '#00bcd4', '#8bc34a'
];

function getTagColor(tag) {
  const key = tag.trim().toLowerCase();
  if (!tagColors[key]) {
    const index = Object.keys(tagColors).length % tagPalette.length;
    tagColors[key] = tagPalette[index];
  }
  return tagColors[key];
}

function renderTagChips(tags, containerId, onRemove) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  (tags || []).forEach(tag => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.style.background = getTagColor(tag);
    chip.textContent = tag;

    if (onRemove) {
      const btn = document.createElement('button');
      btn.className = 'tag-remove';
      btn.textContent = '✕';
      btn.addEventListener('click', () => onRemove(tag));
      chip.appendChild(btn);
    }

    container.appendChild(chip);
  });
}

function addTagToNode(node, tag) {
  tag = tag.trim();
  if (!tag) return;

  const existing = node.data('tags') || [];
  if (existing.map(t => t.toLowerCase()).includes(tag.toLowerCase())) return;

  const updated = [...existing, tag];
  node.data('tags', updated);

  const modelNode = graphModel.nodes.find(n => n.data.id === node.id());
  if (modelNode) modelNode.data.tags = updated;

  // Ensure color is registered
  getTagColor(tag);

  //renderTagChips(updated, 'tag-container', (removedTag) => {
  //  removeTagFromNode(node, removedTag);
  //});
  updateAllGroupProgress();
  refreshTagDisplay();
}

function removeTagFromNode(node, tag) {
  const updated = (node.data('tags') || []).filter(t => t !== tag);
  node.data('tags', updated);

  const modelNode = graphModel.nodes.find(n => n.data.id === node.id());
  if (modelNode) modelNode.data.tags = updated;

  //renderTagChips(updated, 'tag-container', (removedTag) => {
  //  removeTagFromNode(node, removedTag);
  //});
  updateAllGroupProgress();
  refreshTagDisplay();
}

// Tag input handler in node panel
document.getElementById('btn-add-tag').addEventListener('click', () => {
  if (!panelNode) return;
  const input = document.getElementById('panel-tag-input');
  addTagToNode(panelNode, input.value);
  input.value = '';
});

document.getElementById('panel-tag-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (!panelNode) return;
    addTagToNode(panelNode, e.target.value);
    e.target.value = '';
  }
});

function refreshTagDisplay() {
  if (!panelNode) return;
  const tags = panelNode.data('tags') || [];
  renderTagChips(tags, 'tag-container', (tag) => {
    const updated = (panelNode.data('tags') || []).filter(t => t !== tag);
    panelNode.data('tags', updated);
    const modelNode = graphModel.nodes.find(n => n.data.id === panelNode.id());
    if (modelNode) modelNode.data.tags = updated;
    refreshTagDisplay();
  });
}

let newPaintTags = [];

function renderPaintTagChips() {
  renderTagChips(newPaintTags, 'paint-tag-container', (tag) => {
    newPaintTags = newPaintTags.filter(t => t !== tag);
    renderPaintTagChips();
  });
}

document.getElementById('btn-add-paint-tag').addEventListener('click', () => {
  const input = document.getElementById('new-paint-tags');
  const tag = input.value.trim();
  if (!tag || newPaintTags.map(t => t.toLowerCase()).includes(tag.toLowerCase())) return;
  newPaintTags.push(tag);
  getTagColor(tag);
  renderPaintTagChips();
  input.value = '';
});

document.getElementById('new-paint-tags').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const tag = e.target.value.trim();
    if (!tag || newPaintTags.map(t => t.toLowerCase()).includes(tag.toLowerCase())) return;
    newPaintTags.push(tag);
    getTagColor(tag);
    renderPaintTagChips();
    e.target.value = '';
  }
});

const goldenStandard = {}; // tag -> minimum count

// Settings panel toggle
document.getElementById('btn-settings').addEventListener('click', () => {
  document.getElementById('settings-panel').classList.toggle('open');
});

document.getElementById('settings-panel-close').addEventListener('click', () => {
  document.getElementById('settings-panel').classList.remove('open');
});

// Node size scaling
document.getElementById('setting-base-size').addEventListener('input', (e) => {
  settings.baseSize = parseInt(e.target.value);
  cy.nodes().forEach(n => updateNodeSize(n));
});

document.getElementById('setting-size-per-edge').addEventListener('input', (e) => {
  settings.sizePerEdge = parseInt(e.target.value);
  cy.nodes().forEach(n => updateNodeSize(n));
});

// Update updateNodeSize to use settings
function updateNodeSize(node) {
  if (node.data('isGroup')) return; // don't resize group nodes
  const degree = node.connectedEdges().length;
  const size = settings.baseSize + (degree * settings.sizePerEdge);
  node.style({ width: size, height: size });
}

// Default edge strength slider
document.getElementById('setting-default-strength').addEventListener('input', (e) => {
  settings.defaultStrength = parseInt(e.target.value);
  document.getElementById('setting-strength-display').textContent = e.target.value;
});

// Default edge style
document.getElementById('setting-default-style').addEventListener('change', (e) => {
  settings.defaultStyle = e.target.value;
});

// Group edge inheritance
document.getElementById('setting-inheritance').addEventListener('change', (e) => {
  settings.inheritance = e.target.value;
});

// Golden standard
function renderGoldenStandard() {
  const list = document.getElementById('golden-standard-list');
  list.innerHTML = '';

  if (Object.keys(goldenStandard).length === 0) {
    list.innerHTML = '<div style="font-size:12px;color:#999;">No tags defined yet.</div>';
    return;
  }

  Object.entries(goldenStandard).forEach(([tag, count]) => {
    const row = document.createElement('div');
    row.className = 'golden-tag-row';

    const chip = document.createElement('span');
    chip.className = 'golden-tag-chip';
    chip.style.background = getTagColor(tag);
    chip.textContent = tag;

    const countEl = document.createElement('span');
    countEl.className = 'golden-tag-count';
    countEl.textContent = `×${count}`;

    const del = document.createElement('button');
    del.className = 'golden-tag-remove';
    del.textContent = '✕';
    del.addEventListener('click', () => {
      delete goldenStandard[tag];
      renderGoldenStandard();
      updateAllGroupProgress();
    });

    row.appendChild(chip);
    row.appendChild(countEl);
    row.appendChild(del);
    list.appendChild(row);
  });
}

document.getElementById('btn-add-golden-tag').addEventListener('click', () => {
  const tag = document.getElementById('golden-tag-input').value.trim();
  const count = parseInt(document.getElementById('golden-tag-count').value) || 1;
  if (!tag) return;

  goldenStandard[tag.toLowerCase()] = count;
  getTagColor(tag); // ensure color registered
  document.getElementById('golden-tag-input').value = '';
  document.getElementById('golden-tag-count').value = 1;

  renderGoldenStandard();
  updateAllGroupProgress();
});

document.getElementById('golden-tag-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btn-add-golden-tag').click();
});

// Calculate how close a group is to the golden standard
function getGroupProgress(groupId) {
  const group = groups[groupId];
  if (!group || Object.keys(goldenStandard).length === 0) return null;

  const tagCounts = {};
  group.memberIds.forEach(id => {
    const tags = cy.getElementById(id).data('tags') || [];
    tags.forEach(tag => {
      const key = tag.toLowerCase();
      tagCounts[key] = (tagCounts[key] || 0) + 1;
    });
  });

  let met = 0;
  const total = Object.keys(goldenStandard).length;

  Object.entries(goldenStandard).forEach(([tag, required]) => {
    if ((tagCounts[tag] || 0) >= required) met++;
  });

  return { met, total, complete: met === total };
}

function updateGroupProgressDisplay(groupId) {
  const progress = getGroupProgress(groupId);
  const node = cy.getElementById(groupId);
  if (!node || !progress) return;

  if (progress.complete) {
    node.style({
      'border-width': 3,
      'border-color': '#f1c40f',
      'border-style': 'solid'
    });
    // Add a label overlay showing the stamp
    node.data('label', `${groups[groupId].label} ⭐`);
  } else {
    node.style({
      'border-width': 2,
      'border-color': '#bdc3c7'
    });
    const pct = Math.round((progress.met / progress.total) * 100);
    node.data('label', `${groups[groupId].label} (${pct}%)`);
  }
}

function updateAllGroupProgress() {
  Object.keys(groups).forEach(groupId => {
    updateGroupProgressDisplay(groupId);
  });
}

document.getElementById('btn-group-email').addEventListener('click', () => {
  if (!panelGroup) return;
  const group = groups[panelGroup.id()];

  const emails = group.memberIds
    .map(id => cy.getElementById(id).data('email'))
    .filter(Boolean); // skip members with no email

  if (emails.length === 0) {
    alert('No members have emails defined.');
    return;
  }

  const mailto = `mailto:${emails.join(',')}`;
  window.open(mailto);
});

});

