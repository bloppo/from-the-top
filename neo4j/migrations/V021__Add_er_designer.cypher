CREATE CONSTRAINT er_model_id IF NOT EXISTS FOR (m:ERModel) REQUIRE m.id IS UNIQUE;

CREATE CONSTRAINT er_model_name IF NOT EXISTS FOR (m:ERModel) REQUIRE m.nameKey IS UNIQUE;

MATCH (admin:Role {name: 'admin'})
UNWIND ['erd:read', 'erd:create', 'erd:update', 'erd:delete'] AS grantName
MERGE (permission:Permission {name: grantName})
MERGE (admin)-[:GRANTS]->(permission)
RETURN permission.name AS migrationTarget;

MERGE (m:ERModel {id: 'customer-orders'})
ON CREATE SET m.name = 'Customer ordering', m.nameKey = 'customer ordering', m.revision = 1,
  m.document = '{"tables":[{"id":"Customers","name":"Customers","x":40,"y":60,"columns":[{"id":"Customers_customer_id","name":"customer_id","dataType":"UUID","primary":true,"nullable":false,"unique":false,"defaultValue":""},{"id":"Customers_name","name":"name","dataType":"TEXT","primary":false,"nullable":false,"unique":false,"defaultValue":""},{"id":"Customers_email","name":"email","dataType":"TEXT","primary":false,"nullable":false,"unique":false,"defaultValue":""},{"id":"Customers_active","name":"active","dataType":"BOOLEAN","primary":false,"nullable":false,"unique":false,"defaultValue":""}]},{"id":"Orders","name":"Orders","x":460,"y":60,"columns":[{"id":"Orders_order_id","name":"order_id","dataType":"UUID","primary":true,"nullable":false,"unique":false,"defaultValue":""},{"id":"Orders_customer_id","name":"customer_id","dataType":"UUID","primary":false,"nullable":false,"unique":false,"defaultValue":""},{"id":"Orders_order_date","name":"order_date","dataType":"DATE","primary":false,"nullable":false,"unique":false,"defaultValue":""},{"id":"Orders_total","name":"total","dataType":"DECIMAL","primary":false,"nullable":false,"unique":false,"defaultValue":""}]},{"id":"OrderItems","name":"OrderItems","x":880,"y":60,"columns":[{"id":"OrderItems_item_id","name":"item_id","dataType":"UUID","primary":true,"nullable":false,"unique":false,"defaultValue":""},{"id":"OrderItems_order_id","name":"order_id","dataType":"UUID","primary":false,"nullable":false,"unique":false,"defaultValue":""},{"id":"OrderItems_quantity","name":"quantity","dataType":"INTEGER","primary":false,"nullable":false,"unique":false,"defaultValue":""},{"id":"OrderItems_price","name":"price","dataType":"DECIMAL","primary":false,"nullable":false,"unique":false,"defaultValue":""}]}],"relationships":[{"id":"link0","source":"Customers_customer_id","target":"Orders_customer_id","cardinality":"1:N"},{"id":"link1","source":"Orders_order_id","target":"OrderItems_order_id","cardinality":"1:N"}]}'
RETURN m.id AS migrationTarget;
