<div>
  <Suspense {loadWelcome(), welcome}>  
  <main class="flex flex-col items-center justify-center h-[80vh]">

    <If {welcome().type === 'loading'}>
      <p class="p-5">Loading welcome message...</p>
    <ElseIf {welcome().type === 'error'}>
      <p class="p-5">Could not load the welcome message: {welcome().error?.message}</p>
    </ElseIf>
    <Else>
      <div class="p-5 flex flex-col items-center justify-center">
        <h2 class="text-4xl font-bold mb-3">{welcome().data}</h2>
        <p class="mb-3">This is a simple router example using Dimono.</p>
         <Counter count={count} />
      </div>
    </Else>
    </If>
  </main>
</Suspense>

</div>

<script>
  const loadWelcome = async () => {
     await new Promise(resolve => setTimeout(resolve, 1000))
    return 'Welcome to Dimono!'
  }

  const count = newReactive(0)
</script>


<Nested Counter>
  <button onclick={() => props.count.increment()} class="bg-blue-100 hover:bg-blue-200  font-bold py-2 px-4 rounded-2xl">
    Count: {props.count()}
  </button>
</Nested>