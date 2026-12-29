CREATE CONSTRAINT ddd_one_root_per_aggregate IF NOT EXISTS
FOR (e:DDDEntity) REQUIRE e.rootFor IS UNIQUE;

CREATE INDEX ddd_attribute_type IF NOT EXISTS
FOR (a:DDDAttribute) ON (a.typeId);

CREATE INDEX ddd_children IF NOT EXISTS
FOR (m:DDDModel) ON (m.parentId);
