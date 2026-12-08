What await does?
- If there's await, it will wait until the promise is completed  If there's no await, code proceeds to execute the next line even if the promise is not met
 Code link - await page.goto('http://localhost:4020/');
In the code link, if there's no await there it calls the page and then proceed executing the next line of code
- await also works at the top level of a module
