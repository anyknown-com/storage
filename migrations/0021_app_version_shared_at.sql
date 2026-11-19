alter table app_version add column shared_at timestamptz;

update app_version as v set shared_at = now()
from app as a where a.id = v.app_id and a.shared_version = v.version;
