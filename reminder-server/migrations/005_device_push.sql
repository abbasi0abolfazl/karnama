ALTER TABLE push_devices ADD COLUMN device_id TEXT REFERENCES devices(id);
CREATE INDEX idx_push_devices_device ON push_devices(device_id);
