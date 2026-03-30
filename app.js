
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

let mousepos = { x: 0, y: 0 };
cy.on('mousemove', (e) => {
  mousepos = e.Position;
});

let rawmousepos = { x: 0, y: 0 };
document.addEventListener('mousemove', (e) => {
  rawmousepos = { x: e.clientX, y: e.clientY };
});


function addPerson(position) {
  const id = crypto.randomUUID();
  const node = {
    data: { id, label: "New Person", university: "none" },
    position
  };
  graphModel.nodes.push(node);
  const added = cy.add(node);
  editLabel(added);  // <-- immediately prompt for name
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
      strength: 5,
      potential: false
    }
  };

  graphModel.edges.push(edge);
  const added = cy.add(edge);
    added.style({
    'line-color': getStrengthColor(5),
    'line-style': 'solid',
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
  if (e.key === 'i' && hoveredNode){
     if (hoveredNode.data('isGroup')) {
    openGroupPanel(hoveredNode);
  } else {
    openPanel(hoveredNode);
  }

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

// Delete selected edge with Delete key
cy.on('tap', 'edge', (e) => {
  cy.$(':selected').unselect();
  e.target.select();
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
    groups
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

// Open edge panel on tap
cy.on('tap', 'edge', (e) => {
  cy.$(':selected').unselect();
  e.target.select();
  openEdgePanel(e.target);
});


let selectedNodes = new Set();
let panelGroup = null;

let tieGroup = null; // first batch of shift-clicked nodes waiting to be tied

// Track shift-clicked nodes for grouping
cy.on('tap', 'node', (e) => {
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

      // Only add if the other node is not also in the group
      if (!memberIds.includes(otherId)) {
        const existing = externalTargets.get(otherId);
        const potential = edge.data('potential') || false;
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
}

function openGroupPanel(node) {
  const groupId = node.id();
  const group = groups[groupId];
  if (!group) return;

  panelGroup = node;
  document.getElementById('group-panel-label').value = group.label;
  document.getElementById('group-panel-name').textContent = group.label;
  document.getElementById('group-panel-comments').value = group.comments || '';

  // Populate members
  const memberList = document.getElementById('group-member-list');
  memberList.innerHTML = '';
  
  const emailList = document.getElementById('group-email-list');
  emailList.innerHTML = '';
  
  const institutionList = document.getElementById('group-institution-list');
  institutionList.innerHTML = '';
  
  const institutions = new Set();

  group.memberIds.forEach(id => {
    const member = cy.getElementById(id);
    const data = member.data();

    // Member name
    const li = document.createElement('li');
    li.textContent = data.label || 'Unnamed';
    memberList.appendChild(li);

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
    { id: 'p2', label: 'Jenny L. Borges', institution: 'University of Toronto', role: 'PhD Student', email: 'circularAvenues@buenosaires.edu', comments: 'Alice\'s advisee.', position: { x: 450, y: 350 } },
    { id: 'p3', label: 'Leonardo Szymborska', institution: 'Stanford', role: 'Professor', email: 'Lsz@birthday.edu', comments: 'Collaborates with Alice on grants.', position: { x: 150, y: 350 } },
    { id: 'p4', label: 'Daisy Bell', institution: 'Stanford', role: 'Researcher', email: 'DBell@bell.labs.edu', comments: 'Works closely with Carol.', position: { x: 150, y: 500 } },
    { id: 'p5', label: 'P.D.Q. Bach', institution: 'Oberlin', role: 'Professor', email: 'SeventeenTwelve@overture.org', comments: 'Potential collaborator, met at conference.', position: { x: 500, y: 150 } },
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

});

