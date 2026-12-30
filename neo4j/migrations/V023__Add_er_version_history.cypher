CREATE CONSTRAINT er_version_id IF NOT EXISTS
FOR (v:ERVersion) REQUIRE (v.modelId, v.revision) IS UNIQUE;

MATCH (m:ERModel)
MERGE (v:ERVersion {modelId: m.id, revision: m.revision})
ON CREATE SET v.name = m.name, v.document = m.document,
  v.actor = 'system', v.createdAt = timestamp(), v.kind = 'baseline',
  v.description = 'Existing model when history was enabled', v.notes = '', v.label = '';
