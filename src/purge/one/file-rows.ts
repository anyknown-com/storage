import { scrubbed } from "../../file/file";

export const fileRows = `with links as (
    delete from memory_file where person_id = $1 and file_id = $2::uuid
  )
  update file set ${scrubbed} where person_id = $1 and id = $2::uuid`;
