CREATE CONSTRAINT ddd_position_key IF NOT EXISTS
FOR (p:DDDPosition) REQUIRE (p.modelId, p.view) IS UNIQUE;

CREATE INDEX ddd_position_project IF NOT EXISTS
FOR (p:DDDPosition) ON (p.projectId, p.view);
