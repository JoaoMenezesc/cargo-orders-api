-- Runs once, when the database volume is created.
-- The e2e tests use their own database so they never wipe development data.
CREATE DATABASE cargo_orders_test;
