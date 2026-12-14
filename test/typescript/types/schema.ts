// Database schema used to generate the types in ./types.ts.  Run
// ./00_generate.ts to regenerate them after changing this file.
// The test/typegen/typegen.ts test checks that types.ts is up to date.
export const schema = {
  tables: {
    users: {
      columns: 'id:readonly name:required email:required'
    },
    artists: {
      columns: 'id:fixed:type=number name:required:type=string volume:type=number genre:values=rock|metal|folk'
    },
  }
}

export const typegenConfig = {
  name: 'demo'
}
