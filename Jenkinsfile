pipeline {
    agent any

    environment {
        QUAY_REGISTRY  = 'quay.io'
        QUAY_ORG       = 'khanyisa_mdze'
        IMAGE_SERVER   = 'apiflow-studio-server'
        IMAGE_WEB      = 'apiflow-studio-web'
        IMAGE_TAG      = "v${env.BUILD_NUMBER}"
        OPENSHIFT_NS   = 'khanyisa-mdze-dev'
        OPENSHIFT_API  = 'https://api.rm1.0a51.p1.openshiftapps.com:6443'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install & Build') {
            steps {
                sh 'node --version'
                sh 'npm ci'
                sh 'npm run build -w apps/server'
                sh 'npm run build -w apps/web'
            }
        }

        stage('Docker Build & Push') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'quay-token',
                    usernameVariable: 'QUAY_USER',
                    passwordVariable: 'QUAY_PASS'
                )]) {
                    sh "docker login ${QUAY_REGISTRY} -u ${QUAY_USER} -p ${QUAY_PASS}"

                    sh "docker build -f apps/server/Dockerfile -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:${IMAGE_TAG} -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:latest ."
                    sh "docker build -f apps/web/Dockerfile -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:${IMAGE_TAG} -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:latest ."

                    sh "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:${IMAGE_TAG}"
                    sh "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:latest"
                    sh "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:${IMAGE_TAG}"
                    sh "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:latest"
                }
            }
        }

        stage('Deploy to OpenShift') {
            steps {
                script {
                    // Download oc binary inside Jenkins workspace
                    sh "curl -L https://mirror.openshift.com/pub/openshift-v4/clients/ocp/stable/openshift-client-linux.tar.gz -o oc.tar.gz"
                    sh "tar -xzf oc.tar.gz oc"
                    sh "chmod +x oc"

                    withCredentials([string(
                        credentialsId: 'sandbox-openshift-token2',
                        variable: 'OC_TOKEN'
                    )]) {
                        sh "./oc login --token=${OC_TOKEN} --server=${OPENSHIFT_API} --insecure-skip-tls-verify"
                    }

                    sh "./oc project ${OPENSHIFT_NS}"

                    // Apply both manifests with image tag substitution
                    def serverYaml = readFile('deploy/server.yaml')
                    serverYaml = serverYaml.replaceAll('\\$\\{IMAGE\\}', "${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:${IMAGE_TAG}")
                    writeFile file: 'temp-server.yaml', text: serverYaml

                    def webYaml = readFile('deploy/web.yaml')
                    webYaml = webYaml.replaceAll('\\$\\{IMAGE\\}', "${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:${IMAGE_TAG}")
                    writeFile file: 'temp-web.yaml', text: webYaml

                    // Delete existing deployments/services to avoid label conflicts on re-runs
                    sh "./oc delete deployment.apps/apiflow-server service/server --ignore-not-found=true"
                    sh "./oc delete deployment.apps/apiflow-web service/web route.route.openshift.io/apiflow-web --ignore-not-found=true"

                    sh "./oc create -f temp-server.yaml"
                    sh "./oc create -f temp-web.yaml"

                    sh "./oc get all"
                    sh "./oc get route"
                }
            }
        }
    }
}
