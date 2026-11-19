export const fileRows = `with links as (
    delete from memory_file where person_id = $1 and file_id = $2::uuid
  )
  delete from file where person_id = $1 and id = $2::uuid`;
